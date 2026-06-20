import type { Platform } from '@context-bridge/core';
export interface ParsedMessage {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    createdAt?: string;
    parentMessageId?: string;
    metadata?: Record<string, unknown>;
}
export interface ParsedConversation {
    id: string;
    platform: Platform;
    title: string;
    messages: ParsedMessage[];
    createdAt?: string;
    updatedAt?: string;
    metadata?: Record<string, unknown>;
}
export interface Parser {
    readonly platform: Platform;
    /** Returns true if this parser can handle the given raw data */
    canParse(data: string | object): boolean;
    /** Parse raw data into an array of ParsedConversation */
    parse(data: string | object): ParsedConversation[];
}
//# sourceMappingURL=parser-interface.d.ts.map