import { ChatGPTParser } from './chatgpt-parser.js';
import { ClaudeParser } from './claude-parser.js';
import { GeminiParser } from './gemini-parser.js';
import { CodexParser } from './codex-parser.js';
import { GenericJSONParser } from './generic-json-parser.js';
export class ParserRegistry {
    parsers = new Map();
    fallbackParser = null;
    /**
     * Create a registry with all built-in parsers registered.
     * Registration order matters for auto-detection: more specific parsers first,
     * GenericJSONParser last as the fallback.
     */
    static createDefault() {
        const registry = new ParserRegistry();
        registry.register(new ChatGPTParser());
        registry.register(new ClaudeParser());
        registry.register(new GeminiParser());
        registry.register(new CodexParser());
        registry.setFallbackParser(new GenericJSONParser());
        return registry;
    }
    register(parser) {
        this.parsers.set(parser.platform, parser);
    }
    /**
     * Set a fallback parser used when no registered parser matches in autoParse.
     * GenericJSONParser is the typical fallback.
     */
    setFallbackParser(parser) {
        this.fallbackParser = parser;
    }
    unregister(platform) {
        return this.parsers.delete(platform);
    }
    getParser(platform) {
        return this.parsers.get(platform);
    }
    listPlatforms() {
        return Array.from(this.parsers.keys());
    }
    /**
     * Auto-detect which parser can handle the given data and return parsed results.
     * Returns the first matching parser's results, or throws if none match.
     */
    autoParse(data) {
        for (const [platform, parser] of this.parsers) {
            try {
                if (parser.canParse(data)) {
                    return { platform, conversations: parser.parse(data) };
                }
            }
            catch {
                // Parser failed, try next one
                continue;
            }
        }
        // Last resort: try the generic fallback parser
        if (this.fallbackParser) {
            try {
                if (this.fallbackParser.canParse(data)) {
                    return { platform: this.fallbackParser.platform, conversations: this.fallbackParser.parse(data) };
                }
            }
            catch {
                // Fallback also failed
            }
        }
        throw new Error('No parser found that can handle this data');
    }
    /**
     * Parse data with a specific platform parser.
     */
    parseWith(platform, data) {
        const parser = this.parsers.get(platform);
        if (!parser) {
            throw new Error(`No parser registered for platform: ${platform}`);
        }
        return parser.parse(data);
    }
    /**
     * Check which parsers can handle the data (returns all matching platforms).
     */
    detectPlatforms(data) {
        const matches = [];
        for (const [platform, parser] of this.parsers) {
            try {
                if (parser.canParse(data)) {
                    matches.push(platform);
                }
            }
            catch {
                continue;
            }
        }
        return matches;
    }
}
//# sourceMappingURL=parser-registry.js.map