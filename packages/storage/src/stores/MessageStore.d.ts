import type Database from 'better-sqlite3';
import type { Message, MessageBlock, Attachment } from '@context-bridge/core';
export interface CreateMessageInput {
    conversationId: string;
    role: Message['role'];
    content: string;
    blocks?: MessageBlock[];
    attachments?: Attachment[];
}
export interface UpdateMessageInput {
    content?: string;
    blocks?: MessageBlock[];
    attachments?: Attachment[];
}
export declare class MessageStore {
    private db;
    constructor(db?: Database.Database);
    create(input: CreateMessageInput): Message;
    createBatch(inputs: CreateMessageInput[]): Message[];
    getById(id: string): Message | null;
    getByConversationId(conversationId: string): Message[];
    getByConversationIdPaginated(conversationId: string, offset: number, limit: number): Message[];
    update(id: string, input: UpdateMessageInput): Message | null;
    delete(id: string): boolean;
    deleteByConversationId(conversationId: string): number;
    countByConversationId(conversationId: string): number;
    private rowToEntity;
}
//# sourceMappingURL=MessageStore.d.ts.map