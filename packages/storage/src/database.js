import Database from 'better-sqlite3';
import { existsSync, mkdirSync } from 'fs';
import { dirname, resolve } from 'path';
let db = null;
export function getDatabase(dbPath) {
    if (db)
        return db;
    const resolvedPath = dbPath ?? resolve(process.cwd(), 'data', 'context-bridge.db');
    const dir = dirname(resolvedPath);
    if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
    }
    db = new Database(resolvedPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    db.pragma('busy_timeout = 5000');
    return db;
}
export function closeDatabase() {
    if (db) {
        db.close();
        db = null;
    }
}
export function resetDatabase() {
    closeDatabase();
}
//# sourceMappingURL=database.js.map