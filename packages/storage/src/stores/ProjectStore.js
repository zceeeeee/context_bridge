import { generateId, formatDate } from '@context-bridge/core';
import { getDatabase } from '../database.js';
export class ProjectStore {
    db;
    constructor(db) {
        this.db = db ?? getDatabase();
    }
    create(input) {
        const id = generateId();
        const now = formatDate();
        this.db.prepare(`
      INSERT INTO projects (id, name, description, status, related_conversations, artifacts)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, input.name, input.description ?? null, input.status ?? 'active', JSON.stringify(input.relatedConversations ?? []), JSON.stringify(input.artifacts ?? []));
        return this.getById(id);
    }
    getById(id) {
        const row = this.db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
        return row ? this.rowToEntity(row) : null;
    }
    getAll() {
        const rows = this.db.prepare('SELECT * FROM projects ORDER BY name ASC').all();
        return rows.map(row => this.rowToEntity(row));
    }
    getByStatus(status) {
        const rows = this.db.prepare('SELECT * FROM projects WHERE status = ? ORDER BY name ASC').all(status);
        return rows.map(row => this.rowToEntity(row));
    }
    getByConversationId(conversationId) {
        const all = this.getAll();
        return all.filter(p => p.conversationIds.includes(conversationId));
    }
    update(id, input) {
        const existing = this.getById(id);
        if (!existing)
            return null;
        this.db.prepare(`
      UPDATE projects
      SET name = ?, description = ?, status = ?, related_conversations = ?, artifacts = ?
      WHERE id = ?
    `).run(input.name ?? existing.name, input.description ?? existing.description ?? null, input.status ?? existing.status, JSON.stringify(input.relatedConversations ?? existing.conversationIds), JSON.stringify(input.artifacts ?? existing.artifactIds), id);
        return this.getById(id);
    }
    delete(id) {
        const result = this.db.prepare('DELETE FROM projects WHERE id = ?').run(id);
        return result.changes > 0;
    }
    count() {
        const row = this.db.prepare('SELECT COUNT(*) as count FROM projects').get();
        return row.count;
    }
    rowToEntity(row) {
        return {
            id: row.id,
            name: row.name,
            description: row.description ?? undefined,
            status: row.status,
            conversationIds: JSON.parse(row.related_conversations),
            artifactIds: JSON.parse(row.artifacts),
            tags: [],
            createdAt: '',
            updatedAt: '',
        };
    }
}
//# sourceMappingURL=ProjectStore.js.map