import { Platform } from '@context-bridge/core';
import type { Parser, ParsedConversation } from './parser-interface.js';
export declare class GenericJSONParser implements Parser {
    readonly platform = Platform.ChatGPT;
    canParse(data: string | object): boolean;
    parse(data: string | object): ParsedConversation[];
    private detectStructure;
    private looksLikeMessage;
    private looksLikeConversation;
    private extractConversations;
    private findMessageArrayKey;
    private parseConversationObject;
    private wrapMessagesAsConversation;
    private parseMessage;
    private normalizeRole;
    private extractTimestamp;
    private inferTitle;
}
//# sourceMappingURL=generic-json-parser.d.ts.map