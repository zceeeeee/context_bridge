import { Platform } from '@context-bridge/core';
import type { Parser, ParsedConversation } from './parser-interface.js';
/**
 * Parser for HTML conversation exports.
 * Supports:
 *   - ChatGPT "Share" page HTML (conversation-turn structure)
 *   - Generic HTML with role-labeled message blocks
 *   - Plain HTML with sequential message-like content
 */
export declare class HtmlParser implements Parser {
    readonly platform = Platform.ChatGPT;
    canParse(data: string | object): boolean;
    /**
     * Synchronous parse. Requires cheerio to be pre-loaded via loadCheerio().
     * Throws if cheerio is not available.
     */
    parse(data: string | object): ParsedConversation[];
    /**
     * Pre-load cheerio so that synchronous parse() works.
     * Call this once before using ParserRegistry.autoParse() with HTML data.
     */
    loadCheerio(): Promise<void>;
    /**
     * Async parse entry point. Guarantees cheerio is loaded before parsing.
     * Preferred over parse() when cheerio may not be loaded yet.
     */
    parseHtml(html: string): Promise<ParsedConversation[]>;
    private doParse;
    private extractTitle;
    private extractMessages;
    /**
     * ChatGPT share page format.
     * Uses data attributes, class patterns, or __NEXT_DATA__ script.
     */
    private extractChatGPTSharePage;
    /**
     * Extract messages from ChatGPT __NEXT_DATA__ mapping structure (BFS).
     */
    private parseMappingFromNextData;
    /**
     * Extract messages with explicit role labels like "User:" / "Assistant:".
     */
    private extractLabeledMessages;
    /**
     * Last-resort: alternating block-level elements as user/assistant turns.
     */
    private extractAlternatingBlocks;
    private mapRole;
    private cleanText;
}
//# sourceMappingURL=html-parser.d.ts.map