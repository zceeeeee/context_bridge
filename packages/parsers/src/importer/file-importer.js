import { readFile, readdir, mkdir } from 'fs/promises';
import { join, extname, basename } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';
import { ImportStatus } from '@context-bridge/core';
import { ParserRegistry } from '../parsers/parser-registry.js';
import { HtmlParser } from '../parsers/html-parser.js';
import { Normalizer } from '../normalizer.js';
import { createProgressInfo } from './progress.js';
// Dynamic imports for ESM-only / CJS modules
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let AdmZipClass;
let globFn;
async function ensureAdmZip() {
    if (!AdmZipClass) {
        const mod = await import('adm-zip');
        AdmZipClass = mod.default ?? mod;
    }
}
async function ensureGlob() {
    if (!globFn) {
        const mod = await import('glob');
        globFn = mod.glob;
    }
}
export class FileImporter {
    registry;
    normalizer;
    htmlParser;
    sourceUriIndex;
    onProgress;
    constructor(registry, options) {
        this.registry = registry ?? new ParserRegistry();
        this.normalizer = new Normalizer();
        this.htmlParser = new HtmlParser();
        this.sourceUriIndex = options?.sourceUriIndex ?? new Map();
        this.onProgress = options?.onProgress;
    }
    getRegistry() {
        return this.registry;
    }
    getNormalizer() {
        return this.normalizer;
    }
    /**
     * Set the source_uri index for incremental deduplication.
     * Call this before importing to enable skip-existing behavior.
     */
    setSourceUriIndex(index) {
        this.sourceUriIndex = index;
    }
    /**
     * Set or replace the progress callback.
     */
    setOnProgress(callback) {
        this.onProgress = callback;
    }
    /**
     * Auto-detect file type and import.
     * Supports: .json, .zip, .jsonl, .html, .htm
     */
    async importFile(filePath) {
        this.emitProgress('scanning', 0, 0, 0, 0, [], basename(filePath));
        const ext = extname(filePath).toLowerCase();
        switch (ext) {
            case '.json':
                return this.importJson(filePath);
            case '.zip':
                return this.importZip(filePath);
            case '.jsonl':
                return this.importJsonl(filePath);
            case '.html':
            case '.htm':
                return this.importHtml(filePath);
            default:
                return this.makeErrorResult(`Unsupported file extension: ${ext}`);
        }
    }
    /**
     * Import a JSON file (single conversation or array).
     */
    async importJson(filePath) {
        try {
            const content = await readFile(filePath, 'utf-8');
            const data = JSON.parse(content);
            // If it's an array, try to parse as conversations directly
            if (Array.isArray(data)) {
                return this.parseAndNormalize(data, filePath);
            }
            // If it's an object, check for nested conversation arrays
            if (typeof data === 'object' && data !== null) {
                // Check common export formats
                const nestedArrays = ['conversations', 'chats', 'data', 'items'];
                for (const key of nestedArrays) {
                    if (Array.isArray(data[key])) {
                        return this.parseAndNormalize(data[key], filePath);
                    }
                }
                // Try as single conversation
                return this.parseAndNormalize(data, filePath);
            }
            return this.makeErrorResult('JSON file does not contain recognizable conversation data');
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            return this.makeErrorResult(`Failed to read/parse JSON file: ${message}`);
        }
    }
    /**
     * Import a JSONL file (one JSON object per line).
     */
    async importJsonl(filePath) {
        try {
            const content = await readFile(filePath, 'utf-8');
            const lines = content
                .split('\n')
                .map((l) => l.trim())
                .filter(Boolean);
            this.emitProgress('parsing', lines.length, 0, 0, 0, [], basename(filePath));
            const allResults = [];
            const allErrors = [];
            let failed = 0;
            let skipped = 0;
            for (let i = 0; i < lines.length; i++) {
                try {
                    const data = JSON.parse(lines[i]);
                    const parsed = this.registry.autoParse(data);
                    // Incremental dedup check
                    const { kept, skippedCount } = this.filterDuplicates(parsed.conversations, filePath);
                    skipped += skippedCount;
                    const normalized = this.normalizer.normalizeAll(kept);
                    allResults.push(...normalized);
                    this.emitProgress('normalizing', lines.length, allResults.length, skipped, failed, allErrors, basename(filePath));
                }
                catch (err) {
                    failed++;
                    allErrors.push({
                        itemIndex: i,
                        message: err instanceof Error ? err.message : String(err),
                        rawInput: lines[i].slice(0, 500),
                    });
                    this.emitProgress('parsing', lines.length, allResults.length, skipped, failed, allErrors, basename(filePath));
                }
            }
            this.emitProgress('done', lines.length, allResults.length, skipped, failed, allErrors, basename(filePath));
            return {
                status: failed === 0 ? ImportStatus.Completed : allResults.length > 0 ? ImportStatus.Partial : ImportStatus.Failed,
                results: allResults,
                errors: allErrors,
                totalItems: lines.length,
                processedItems: allResults.length,
                failedItems: failed,
                skippedItems: skipped,
            };
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            return this.makeErrorResult(`Failed to read JSONL file: ${message}`);
        }
    }
    /**
     * Import an HTML file (ChatGPT share page, generic conversation HTML).
     */
    async importHtml(filePath) {
        try {
            const content = await readFile(filePath, 'utf-8');
            this.emitProgress('parsing', 1, 0, 0, 0, [], basename(filePath));
            const conversations = await this.htmlParser.parseHtml(content);
            // Incremental dedup
            const { kept, skippedCount } = this.filterDuplicates(conversations, filePath);
            const results = this.normalizer.normalizeAll(kept);
            this.emitProgress('done', 1, results.length, skippedCount, 0, [], basename(filePath));
            return {
                status: ImportStatus.Completed,
                platform: this.htmlParser.platform,
                results,
                errors: [],
                totalItems: conversations.length,
                processedItems: results.length,
                failedItems: 0,
                skippedItems: skippedCount,
            };
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            return this.makeErrorResult(`Failed to import HTML file: ${message}`);
        }
    }
    /**
     * Import a ZIP file: extract, scan for JSON/HTML files, parse each.
     */
    async importZip(filePath) {
        await ensureAdmZip();
        const allResults = [];
        const allErrors = [];
        let totalItems = 0;
        let failed = 0;
        let skipped = 0;
        try {
            const zip = new AdmZipClass(filePath);
            const entries = zip.getEntries();
            const tempDir = join(tmpdir(), `context-bridge-${randomUUID()}`);
            await mkdir(tempDir, { recursive: true });
            // Filter for parseable files
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const parseableEntries = entries.filter((entry) => {
                if (entry.isDirectory)
                    return false;
                const ext = extname(entry.entryName).toLowerCase();
                return ['.json', '.jsonl', '.html', '.htm'].includes(ext);
            });
            totalItems = parseableEntries.length;
            this.emitProgress('scanning', totalItems, 0, 0, 0, [], basename(filePath));
            for (let i = 0; i < parseableEntries.length; i++) {
                const entry = parseableEntries[i];
                const entryName = entry.entryName;
                this.emitProgress('parsing', totalItems, allResults.length, skipped, failed, allErrors, entryName);
                try {
                    const content = entry.getData().toString('utf-8');
                    const ext = extname(entryName).toLowerCase();
                    if (ext === '.jsonl') {
                        const lines = content.split('\n').map((l) => l.trim()).filter(Boolean);
                        for (const line of lines) {
                            try {
                                const data = JSON.parse(line);
                                const parsed = this.registry.autoParse(data);
                                const { kept, skippedCount } = this.filterDuplicates(parsed.conversations, `${filePath}#${entryName}`);
                                skipped += skippedCount;
                                const normalized = this.normalizer.normalizeAll(kept);
                                allResults.push(...normalized);
                            }
                            catch (err) {
                                failed++;
                                allErrors.push({
                                    itemIndex: i,
                                    message: `JSONL parse error in ${entryName}: ${err instanceof Error ? err.message : String(err)}`,
                                    rawInput: line.slice(0, 500),
                                });
                            }
                        }
                    }
                    else if (ext === '.html' || ext === '.htm') {
                        try {
                            const conversations = await this.htmlParser.parseHtml(content);
                            const { kept, skippedCount } = this.filterDuplicates(conversations, `${filePath}#${entryName}`);
                            skipped += skippedCount;
                            const normalized = this.normalizer.normalizeAll(kept);
                            allResults.push(...normalized);
                        }
                        catch (err) {
                            failed++;
                            allErrors.push({
                                itemIndex: i,
                                message: `HTML parse error in ${entryName}: ${err instanceof Error ? err.message : String(err)}`,
                            });
                        }
                    }
                    else {
                        const data = JSON.parse(content);
                        const toParse = Array.isArray(data) ? data : [data];
                        const parsed = this.registry.autoParse(toParse);
                        const { kept, skippedCount } = this.filterDuplicates(parsed.conversations, `${filePath}#${entryName}`);
                        skipped += skippedCount;
                        const normalized = this.normalizer.normalizeAll(kept);
                        allResults.push(...normalized);
                    }
                }
                catch (err) {
                    failed++;
                    allErrors.push({
                        itemIndex: i,
                        message: `Failed to process ${entryName}: ${err instanceof Error ? err.message : String(err)}`,
                    });
                }
                this.emitProgress('normalizing', totalItems, allResults.length, skipped, failed, allErrors, entryName);
            }
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            return this.makeErrorResult(`Failed to open ZIP file: ${message}`);
        }
        this.emitProgress('done', totalItems, allResults.length, skipped, failed, allErrors);
        return {
            status: failed === 0 ? ImportStatus.Completed : allResults.length > 0 ? ImportStatus.Partial : ImportStatus.Failed,
            results: allResults,
            errors: allErrors,
            totalItems,
            processedItems: allResults.length,
            failedItems: failed,
            skippedItems: skipped,
        };
    }
    /**
     * Import all parseable files from a folder (recursive).
     */
    async importFolder(folderPath) {
        const allResults = [];
        const allErrors = [];
        let totalItems = 0;
        let failed = 0;
        let skipped = 0;
        try {
            const files = await this.scanFolder(folderPath);
            totalItems = files.length;
            this.emitProgress('scanning', totalItems, 0, 0, 0, []);
            for (let i = 0; i < files.length; i++) {
                const filePath = files[i];
                this.emitProgress('parsing', totalItems, allResults.length, skipped, failed, allErrors, basename(filePath));
                try {
                    const result = await this.importFile(filePath);
                    allResults.push(...result.results);
                    allErrors.push(...result.errors);
                    failed += result.failedItems;
                    skipped += result.skippedItems;
                }
                catch (err) {
                    failed++;
                    allErrors.push({
                        itemIndex: i,
                        message: `Failed to import ${filePath}: ${err instanceof Error ? err.message : String(err)}`,
                    });
                }
            }
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            return this.makeErrorResult(`Failed to scan folder: ${message}`);
        }
        this.emitProgress('done', totalItems, allResults.length, skipped, failed, allErrors);
        return {
            status: failed === 0 ? ImportStatus.Completed : allResults.length > 0 ? ImportStatus.Partial : ImportStatus.Failed,
            results: allResults,
            errors: allErrors,
            totalItems,
            processedItems: allResults.length,
            failedItems: failed,
            skippedItems: skipped,
        };
    }
    // ==================== Incremental Dedup ====================
    /**
     * Filter out conversations whose source_uri already exists in the index.
     * Returns { kept, skippedCount } where kept are non-duplicate conversations.
     */
    filterDuplicates(conversations, sourcePrefix) {
        if (this.sourceUriIndex.size === 0) {
            return { kept: conversations, skippedCount: 0 };
        }
        const kept = [];
        let skippedCount = 0;
        for (const conv of conversations) {
            const sourceUri = this.buildSourceUri(sourcePrefix, conv.id);
            if (this.sourceUriIndex.has(sourceUri)) {
                skippedCount++;
                continue;
            }
            // Register in the index so subsequent duplicates within the same batch are caught
            this.sourceUriIndex.set(sourceUri, conv.id);
            kept.push(conv);
        }
        return { kept, skippedCount };
    }
    /**
     * Build a deterministic source_uri for a conversation.
     */
    buildSourceUri(sourcePrefix, conversationId) {
        return `${sourcePrefix}::${conversationId}`;
    }
    // ==================== Progress ====================
    emitProgress(phase, total, processed, skipped, failed, errors, currentFile) {
        if (!this.onProgress)
            return;
        this.onProgress(createProgressInfo(phase, total, processed, skipped, failed, errors, currentFile));
    }
    // ==================== Private Helpers ====================
    parseAndNormalize(data, source) {
        try {
            this.emitProgress('parsing', 1, 0, 0, 0, [], basename(source));
            const { platform, conversations } = this.registry.autoParse(data);
            // Incremental dedup
            const { kept, skippedCount } = this.filterDuplicates(conversations, source);
            this.emitProgress('normalizing', conversations.length, 0, skippedCount, 0, [], basename(source));
            const results = this.normalizer.normalizeAll(kept);
            this.emitProgress('done', conversations.length, results.length, skippedCount, 0, [], basename(source));
            return {
                status: ImportStatus.Completed,
                platform,
                results,
                errors: [],
                totalItems: conversations.length,
                processedItems: results.length,
                failedItems: 0,
                skippedItems: skippedCount,
            };
        }
        catch (err) {
            return this.makeErrorResult(`No parser could handle data from ${source}: ${err instanceof Error ? err.message : String(err)}`);
        }
    }
    async scanFolder(folderPath) {
        await ensureGlob();
        const files = [];
        async function walk(dir) {
            const entries = await readdir(dir, { withFileTypes: true });
            for (const entry of entries) {
                const fullPath = join(dir, entry.name);
                if (entry.isDirectory()) {
                    // Skip node_modules and hidden dirs
                    if (!entry.name.startsWith('.') && entry.name !== 'node_modules') {
                        await walk(fullPath);
                    }
                }
                else {
                    const ext = extname(entry.name).toLowerCase();
                    if (['.json', '.jsonl', '.zip', '.html', '.htm'].includes(ext)) {
                        files.push(fullPath);
                    }
                }
            }
        }
        await walk(folderPath);
        return files;
    }
    makeErrorResult(message) {
        this.emitProgress('done', 0, 0, 0, 1, [{ itemIndex: -1, message }]);
        return {
            status: ImportStatus.Failed,
            results: [],
            errors: [{ itemIndex: -1, message }],
            totalItems: 0,
            processedItems: 0,
            failedItems: 1,
            skippedItems: 0,
        };
    }
}
//# sourceMappingURL=file-importer.js.map