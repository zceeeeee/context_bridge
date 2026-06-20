import type Database from 'better-sqlite3';
import type { Conversation, Platform, RawStatus } from '@context-bridge/core';
export interface CreateConversationInput {
    platform: Platform;
    title: string;
    summary?: string;
    tags?: string[];
    sourceUri?: string;
    rawStatus?: RawStatus;
}
export interface UpdateConversationInput {
    title?: string;
    summary?: string;
    tags?: string[];
    sourceUri?: string;
    rawStatus?: RawStatus;
}
export declare class ConversationStore {
    private db;
    constructor(db?: Database.Database);
    create(input: CreateConversationInput): Conversation;
    getById(id: string): Conversation | null;
    getAll(): Conversation[];
    getByPlatform(platform: Platform): Conversation[];
    getByTag(tag: string): Conversation[];
    getRecentlyUpdated(limit: number): Conversation[];
    update(id: string, input: UpdateConversationInput): Conversation | null;
    delete(id: string): boolean;
    count(): number;
    private rowToEntity;
}
//# sourceMappingURL=ConversationStore.d.ts.map