import type Database from 'better-sqlite3';
import type { Memory, MemoryType } from '@context-bridge/core';
export interface CreateMemoryInput {
    type: MemoryType;
    content: string;
    confidence?: number;
    sourceConversations?: string[];
}
export interface UpdateMemoryInput {
    content?: string;
    confidence?: number;
    sourceConversations?: string[];
}
export declare class MemoryStore {
    private db;
    constructor(db?: Database.Database);
    create(input: CreateMemoryInput): Memory;
    getById(id: string): Memory | null;
    getAll(): Memory[];
    getByType(type: MemoryType): Memory[];
    getByMinConfidence(minConfidence: number): Memory[];
    update(id: string, input: UpdateMemoryInput): Memory | null;
    delete(id: string): boolean;
    count(): number;
    private rowToEntity;
}
//# sourceMappingURL=MemoryStore.d.ts.map