import { Platform } from '@context-bridge/core';
import type { Parser, ParsedConversation } from './parser-interface.js';
export declare class ChatGPTParser implements Parser {
    readonly platform = Platform.ChatGPT;
    canParse(data: string | object): boolean;
    parse(data: string | object): ParsedConversation[];
    private isChatGPTConversation;
    private parseConversation;
    /**
     * Walk the mapping tree from root to leaves, collecting messages in order.
     * The tree is a linked list via parent/children references.
     */
    private extractMessages;
    private nodeToMessage;
    private normalizeRole;
    private timestampToISO;
}
//# sourceMappingURL=chatgpt-parser.d.ts.map