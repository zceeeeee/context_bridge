import { generateId, formatDate } from '@context-bridge/core';
import { getDatabase } from '../database.js';
export class MessageStore {
    db;
    constructor(db) {
        this.db = db ?? getDatabase();
    }
    create(input) {
        const id = generateId();
        const now = formatDate();
        this.db.prepare(`
      INSERT INTO messages (id, conversation_id, role, content, created_at, blocks, attachments)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, input.conversationId, input.role, input.content, now, JSON.stringify(input.blocks ?? []), JSON.stringify(input.attachments ?? []));
        return this.getById(id);
    }
    createBatch(inputs) {
        const insert = this.db.prepare(`
      INSERT INTO messages (id, conversation_id, role, content, created_at, blocks, attachments)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
        const results = [];
        const transaction = this.db.transaction((items) => {
            for (const input of items) {
                const id = generateId();
                const now = formatDate();
                insert.run(id, input.conversationId, input.role, input.content, now, JSON.stringify(input.blocks ?? []), JSON.stringify(input.attachments ?? []));
                results.push({
                    id,
                    conversationId: input.conversationId,
                    role: input.role,
                    content: input.content,
                    blocks: input.blocks ?? [],
                    attachments: input.attachments ?? [],
                    createdAt: now,
                });
            }
        });
        transaction(inputs);
        return results;
    }
    getById(id) {
        const row = this.db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
        return row ? this.rowToEntity(row) : null;
    }
    getByConversationId(conversationId) {
        const rows = this.db.prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC').all(conversationId);
        return rows.map(row => this.rowToEntity(row));
    }
    getByConversationIdPaginated(conversationId, offset, limit) {
        const rows = this.db.prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT ? OFFSET ?').all(conversationId, limit, offset);
        return rows.map(row => this.rowToEntity(row));
    }
    update(id, input) {
        const existing = this.getById(id);
        if (!existing)
            return null;
        this.db.prepare(`
      UPDATE messages
      SET content = ?, blocks = ?, attachments = ?
      WHERE id = ?
    `).run(input.content ?? existing.content, JSON.stringify(input.blocks ?? existing.blocks), JSON.stringify(input.attachments ?? existing.attachments), id);
        return this.getById(id);
    }
    delete(id) {
        const result = this.db.prepare('DELETE FROM messages WHERE id = ?').run(id);
        return result.changes > 0;
    }
    deleteByConversationId(conversationId) {
        const result = this.db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(conversationId);
        return result.changes;
    }
    countByConversationId(conversationId) {
        const row = this.db.prepare('SELECT COUNT(*) as count FROM messages WHERE conversation_id = ?').get(conversationId);
        return row.count;
    }
    rowToEntity(row) {
        return {
            id: row.id,
            conversationId: row.conversation_id,
            role: row.role,
            content: row.content,
            blocks: JSON.parse(row.blocks),
            attachments: JSON.parse(row.attachments),
            createdAt: row.created_at,
        };
    }
}
//# sourceMappingURL=MessageStore.js.map