import { Platform } from '@context-bridge/core';
import type { Parser, ParsedConversation } from './parser-interface.js';
export declare class CodexParser implements Parser {
    readonly platform = Platform.Codex;
    canParse(data: string | object): boolean;
    parse(data: string | object): ParsedConversation[];
    private extractSessions;
    private isCodexSession;
    private parseSession;
    private extractMessages;
    private parseMessage;
    private createMessage;
    private normalizeRole;
    private inferTitle;
    private parseTimestamp;
}
//# sourceMappingURL=codex-parser.d.ts.map