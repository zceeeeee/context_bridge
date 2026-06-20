import { generateId, formatDate } from '@context-bridge/core';
import { getDatabase } from '../database.js';
export class MemoryStore {
    db;
    constructor(db) {
        this.db = db ?? getDatabase();
    }
    create(input) {
        const id = generateId();
        const now = formatDate();
        this.db.prepare(`
      INSERT INTO memories (id, type, confidence, content, source_conversations, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, input.type, input.confidence ?? 0, input.content, JSON.stringify(input.sourceConversations ?? []), now);
        return this.getById(id);
    }
    getById(id) {
        const row = this.db.prepare('SELECT * FROM memories WHERE id = ?').get(id);
        return row ? this.rowToEntity(row) : null;
    }
    getAll() {
        const rows = this.db.prepare('SELECT * FROM memories ORDER BY updated_at DESC').all();
        return rows.map(row => this.rowToEntity(row));
    }
    getByType(type) {
        const rows = this.db.prepare('SELECT * FROM memories WHERE type = ? ORDER BY confidence DESC').all(type);
        return rows.map(row => this.rowToEntity(row));
    }
    getByMinConfidence(minConfidence) {
        const rows = this.db.prepare('SELECT * FROM memories WHERE confidence >= ? ORDER BY confidence DESC').all(minConfidence);
        return rows.map(row => this.rowToEntity(row));
    }
    update(id, input) {
        const existing = this.getById(id);
        if (!existing)
            return null;
        const now = formatDate();
        this.db.prepare(`
      UPDATE memories
      SET content = ?, confidence = ?, source_conversations = ?, updated_at = ?
      WHERE id = ?
    `).run(input.content ?? existing.content, input.confidence ?? existing.confidence, JSON.stringify(input.sourceConversations ?? []), now, id);
        return this.getById(id);
    }
    delete(id) {
        const result = this.db.prepare('DELETE FROM memories WHERE id = ?').run(id);
        return result.changes > 0;
    }
    count() {
        const row = this.db.prepare('SELECT COUNT(*) as count FROM memories').get();
        return row.count;
    }
    rowToEntity(row) {
        const sourceConversations = JSON.parse(row.source_conversations);
        return {
            id: row.id,
            type: row.type,
            content: row.content,
            confidence: row.confidence,
            source: sourceConversations[0] ?? '',
            sourceConversations,
            conversationId: sourceConversations[0] ?? undefined,
            createdAt: row.updated_at,
            updatedAt: row.updated_at,
        };
    }
}
//# sourceMappingURL=MemoryStore.js.map