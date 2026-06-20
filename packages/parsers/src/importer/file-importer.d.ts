import type { Platform, ImportError } from '@context-bridge/core';
import { ImportStatus } from '@context-bridge/core';
import { ParserRegistry } from '../parsers/parser-registry.js';
import { Normalizer, type NormalizedResult } from '../normalizer.js';
import type { ProgressCallback } from './progress.js';
export interface ImportResult {
    status: ImportStatus;
    platform?: Platform;
    results: NormalizedResult[];
    errors: ImportError[];
    totalItems: number;
    processedItems: number;
    failedItems: number;
    skippedItems: number;
}
export interface ImportProgress {
    total: number;
    processed: number;
    failed: number;
    errors: ImportError[];
}
/**
 * Deduplication entry for incremental import.
 * Maps source_uri -> conversation id.
 */
export type SourceUriIndex = Map<string, string>;
export interface FileImporterOptions {
    /** Pre-built index of existing source_uri -> conversation id mappings */
    sourceUriIndex?: SourceUriIndex;
    /** Progress callback invoked during import */
    onProgress?: ProgressCallback;
}
export declare class FileImporter {
    private registry;
    private normalizer;
    private htmlParser;
    private sourceUriIndex;
    private onProgress?;
    constructor(registry?: ParserRegistry, options?: FileImporterOptions);
    getRegistry(): ParserRegistry;
    getNormalizer(): Normalizer;
    /**
     * Set the source_uri index for incremental deduplication.
     * Call this before importing to enable skip-existing behavior.
     */
    setSourceUriIndex(index: SourceUriIndex): void;
    /**
     * Set or replace the progress callback.
     */
    setOnProgress(callback: ProgressCallback | undefined): void;
    /**
     * Auto-detect file type and import.
     * Supports: .json, .zip, .jsonl, .html, .htm
     */
    importFile(filePath: string): Promise<ImportResult>;
    /**
     * Import a JSON file (single conversation or array).
     */
    importJson(filePath: string): Promise<ImportResult>;
    /**
     * Import a JSONL file (one JSON object per line).
     */
    importJsonl(filePath: string): Promise<ImportResult>;
    /**
     * Import an HTML file (ChatGPT share page, generic conversation HTML).
     */
    importHtml(filePath: string): Promise<ImportResult>;
    /**
     * Import a ZIP file: extract, scan for JSON/HTML files, parse each.
     */
    importZip(filePath: string): Promise<ImportResult>;
    /**
     * Import all parseable files from a folder (recursive).
     */
    importFolder(folderPath: string): Promise<ImportResult>;
    /**
     * Filter out conversations whose source_uri already exists in the index.
     * Returns { kept, skippedCount } where kept are non-duplicate conversations.
     */
    private filterDuplicates;
    /**
     * Build a deterministic source_uri for a conversation.
     */
    private buildSourceUri;
    private emitProgress;
    private parseAndNormalize;
    private scanFolder;
    private makeErrorResult;
}
//# sourceMappingURL=file-importer.d.ts.map