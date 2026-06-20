import { ImportStatus } from '@context-bridge/core';
import { generateId, formatDate } from '@context-bridge/core';
import { getDatabase } from '../database.js';
export class ImportTaskStore {
    db;
    constructor(db) {
        this.db = db ?? getDatabase();
    }
    create(input) {
        const id = generateId();
        const now = formatDate();
        this.db.prepare(`
      INSERT INTO import_tasks (id, platform, source_type, source_path, status, error_message, created_at, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, input.platform, input.sourceType, input.sourcePath, ImportStatus.Pending, null, now, null);
        return this.getById(id);
    }
    getById(id) {
        const row = this.db.prepare('SELECT * FROM import_tasks WHERE id = ?').get(id);
        return row ? this.rowToEntity(row) : null;
    }
    getAll() {
        const rows = this.db.prepare('SELECT * FROM import_tasks ORDER BY created_at DESC').all();
        return rows.map(row => this.rowToEntity(row));
    }
    getByStatus(status) {
        const rows = this.db.prepare('SELECT * FROM import_tasks WHERE status = ? ORDER BY created_at DESC').all(status);
        return rows.map(row => this.rowToEntity(row));
    }
    getByPlatform(platform) {
        const rows = this.db.prepare('SELECT * FROM import_tasks WHERE platform = ? ORDER BY created_at DESC').all(platform);
        return rows.map(row => this.rowToEntity(row));
    }
    update(id, input) {
        const existing = this.getById(id);
        if (!existing)
            return null;
        this.db.prepare(`
      UPDATE import_tasks
      SET status = ?, error_message = ?, completed_at = ?
      WHERE id = ?
    `).run(input.status ?? existing.status, input.errorMessage ?? null, input.completedAt ?? existing.completedAt ?? null, id);
        return this.getById(id);
    }
    markRunning(id) {
        return this.update(id, { status: ImportStatus.Running });
    }
    markCompleted(id) {
        return this.update(id, {
            status: ImportStatus.Completed,
            completedAt: formatDate(),
        });
    }
    markFailed(id, errorMessage) {
        return this.update(id, {
            status: ImportStatus.Failed,
            errorMessage,
            completedAt: formatDate(),
        });
    }
    delete(id) {
        const result = this.db.prepare('DELETE FROM import_tasks WHERE id = ?').run(id);
        return result.changes > 0;
    }
    count() {
        const row = this.db.prepare('SELECT COUNT(*) as count FROM import_tasks').get();
        return row.count;
    }
    rowToEntity(row) {
        const errors = row.error_message
            ? [{ itemIndex: 0, message: row.error_message }]
            : [];
        return {
            id: row.id,
            platform: row.platform,
            status: row.status,
            source: row.source_path,
            totalItems: 0,
            processedItems: 0,
            failedItems: errors.length,
            errors,
            startedAt: row.created_at,
            completedAt: row.completed_at ?? undefined,
        };
    }
}
//# sourceMappingURL=ImportTaskStore.js.map