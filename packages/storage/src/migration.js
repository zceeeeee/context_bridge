import { getDatabase } from './database.js';
import { ALL_CREATE_STATEMENTS } from './schema.js';
export function initializeDatabase(db) {
    const database = db ?? getDatabase();
    for (const sql of ALL_CREATE_STATEMENTS) {
        database.exec(sql);
    }
}
//# sourceMappingURL=migration.js.map