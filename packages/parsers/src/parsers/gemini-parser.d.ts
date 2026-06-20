import { Platform } from '@context-bridge/core';
import type { Parser, ParsedConversation } from './parser-interface.js';
export declare class GeminiParser implements Parser {
    readonly platform = Platform.Gemini;
    canParse(data: string | object): boolean;
    parse(data: string | object): ParsedConversation[];
    private extractConversations;
    private isGeminiConversation;
    private parseConversation;
    private extractMessages;
    private parseMessage;
    private createMessage;
    private extractContent;
    private normalizeRole;
    private parseTimestamp;
}
//# sourceMappingURL=gemini-parser.d.ts.map