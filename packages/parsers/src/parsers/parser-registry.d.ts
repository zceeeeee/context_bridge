import type { Platform } from '@context-bridge/core';
import type { Parser, ParsedConversation } from './parser-interface.js';
import { GenericJSONParser } from './generic-json-parser.js';
export declare class ParserRegistry {
    private parsers;
    private fallbackParser;
    /**
     * Create a registry with all built-in parsers registered.
     * Registration order matters for auto-detection: more specific parsers first,
     * GenericJSONParser last as the fallback.
     */
    static createDefault(): ParserRegistry;
    register(parser: Parser): void;
    /**
     * Set a fallback parser used when no registered parser matches in autoParse.
     * GenericJSONParser is the typical fallback.
     */
    setFallbackParser(parser: GenericJSONParser): void;
    unregister(platform: Platform): boolean;
    getParser(platform: Platform): Parser | undefined;
    listPlatforms(): Platform[];
    /**
     * Auto-detect which parser can handle the given data and return parsed results.
     * Returns the first matching parser's results, or throws if none match.
     */
    autoParse(data: string | object): {
        platform: Platform;
        conversations: ParsedConversation[];
    };
    /**
     * Parse data with a specific platform parser.
     */
    parseWith(platform: Platform, data: string | object): ParsedConversation[];
    /**
     * Check which parsers can handle the data (returns all matching platforms).
     */
    detectPlatforms(data: string | object): Platform[];
}
//# sourceMappingURL=parser-registry.d.ts.map