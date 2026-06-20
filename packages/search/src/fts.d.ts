import type Database from 'better-sqlite3';
import type { Conversation, Message, Memory, Platform, MemoryType } from '@context-bridge/core';
export declare function initializeFTS(db?: Database.Database): void;
export interface SearchResult<T> {
    item: T;
    rank: number;
    snippet: string;
}
export interface SearchOptions {
    query: string;
    limit?: number;
    offset?: number;
    platform?: Platform;
    type?: MemoryType;
}
export declare function searchConversations(options: SearchOptions, db?: Database.Database): SearchResult<Conversation>[];
export declare function searchMessages(options: SearchOptions, db?: Database.Database): SearchResult<Message>[];
export declare function searchMemories(options: SearchOptions, db?: Database.Database): SearchResult<Memory>[];
export declare function reindex(db?: Database.Database): {
    conversations: number;
    messages: number;
    memories: number;
};
//# sourceMappingURL=fts.d.ts.map