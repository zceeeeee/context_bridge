import { generateId, formatDate } from '@context-bridge/core';
import { getDatabase } from '../database.js';
export class ConversationStore {
    db;
    constructor(db) {
        this.db = db ?? getDatabase();
    }
    create(input) {
        const id = generateId();
        const now = formatDate();
        this.db.prepare(`
      INSERT INTO conversations (id, platform, title, created_at, updated_at, source_uri, tags, summary, raw_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, input.platform, input.title, now, now, input.sourceUri ?? null, JSON.stringify(input.tags ?? []), input.summary ?? null, input.rawStatus ?? 'pending');
        return this.getById(id);
    }
    getById(id) {
        const row = this.db.prepare('SELECT * FROM conversations WHERE id = ?').get(id);
        return row ? this.rowToEntity(row) : null;
    }
    getAll() {
        const rows = this.db.prepare('SELECT * FROM conversations ORDER BY updated_at DESC').all();
        return rows.map(row => this.rowToEntity(row));
    }
    getByPlatform(platform) {
        const rows = this.db.prepare('SELECT * FROM conversations WHERE platform = ? ORDER BY updated_at DESC').all(platform);
        return rows.map(row => this.rowToEntity(row));
    }
    getByTag(tag) {
        const rows = this.db.prepare('SELECT * FROM conversations ORDER BY updated_at DESC').all();
        return rows
            .map(row => this.rowToEntity(row))
            .filter(conv => conv.tags.includes(tag));
    }
    getRecentlyUpdated(limit) {
        const rows = this.db.prepare('SELECT * FROM conversations ORDER BY updated_at DESC LIMIT ?').all(limit);
        return rows.map(row => this.rowToEntity(row));
    }
    update(id, input) {
        const existing = this.getById(id);
        if (!existing)
            return null;
        const now = formatDate();
        this.db.prepare(`
      UPDATE conversations
      SET title = ?, summary = ?, tags = ?, source_uri = ?, raw_status = ?, updated_at = ?
      WHERE id = ?
    `).run(input.title ?? existing.title, input.summary ?? existing.summary ?? null, JSON.stringify(input.tags ?? existing.tags), input.sourceUri ?? null, input.rawStatus ?? 'pending', now, id);
        return this.getById(id);
    }
    delete(id) {
        const result = this.db.prepare('DELETE FROM conversations WHERE id = ?').run(id);
        return result.changes > 0;
    }
    count() {
        const row = this.db.prepare('SELECT COUNT(*) as count FROM conversations').get();
        return row.count;
    }
    rowToEntity(row) {
        return {
            id: row.id,
            platform: row.platform,
            title: row.title,
            summary: row.summary ?? undefined,
            tags: JSON.parse(row.tags),
            messageCount: 0,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            importedAt: row.created_at,
        };
    }
}
//# sourceMappingURL=ConversationStore.js.map