import { generateId } from '@context-bridge/core';
import { getDatabase } from '../database.js';
export class ArtifactStore {
    db;
    constructor(db) {
        this.db = db ?? getDatabase();
    }
    create(input) {
        const id = generateId();
        this.db.prepare(`
      INSERT INTO artifacts (id, type, name, source, linked_project, file_path)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, input.type, input.name, input.source ?? null, input.linkedProject ?? null, input.filePath ?? null);
        return this.getById(id);
    }
    getById(id) {
        const row = this.db.prepare('SELECT * FROM artifacts WHERE id = ?').get(id);
        return row ? this.rowToEntity(row) : null;
    }
    getAll() {
        const rows = this.db.prepare('SELECT * FROM artifacts ORDER BY name ASC').all();
        return rows.map(row => this.rowToEntity(row));
    }
    getByProjectId(projectId) {
        const rows = this.db.prepare('SELECT * FROM artifacts WHERE linked_project = ? ORDER BY name ASC').all(projectId);
        return rows.map(row => this.rowToEntity(row));
    }
    update(id, input) {
        const existing = this.getById(id);
        if (!existing)
            return null;
        this.db.prepare(`
      UPDATE artifacts
      SET type = ?, name = ?, source = ?, linked_project = ?, file_path = ?
      WHERE id = ?
    `).run(input.type ?? existing.mimeType, input.name ?? existing.filename, input.source ?? existing.url ?? null, input.linkedProject ?? existing.projectId ?? null, input.filePath ?? existing.localPath ?? null, id);
        return this.getById(id);
    }
    delete(id) {
        const result = this.db.prepare('DELETE FROM artifacts WHERE id = ?').run(id);
        return result.changes > 0;
    }
    count() {
        const row = this.db.prepare('SELECT COUNT(*) as count FROM artifacts').get();
        return row.count;
    }
    rowToEntity(row) {
        return {
            id: row.id,
            projectId: row.linked_project ?? '',
            filename: row.name,
            mimeType: row.type,
            size: 0,
            url: row.source ?? undefined,
            localPath: row.file_path ?? undefined,
            createdAt: '',
        };
    }
}
//# sourceMappingURL=ArtifactStore.js.map