import { Platform } from '@context-bridge/core';
import type { Parser, ParsedConversation } from './parser-interface.js';
export declare class ClaudeParser implements Parser {
    readonly platform = Platform.Claude;
    canParse(data: string | object): boolean;
    parse(data: string | object): ParsedConversation[];
    private extractConversations;
    private isClaudeConversation;
    private parseConversation;
    private parseMessage;
    private safeISO;
}
//# sourceMappingURL=claude-parser.d.ts.map