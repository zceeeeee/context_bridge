import type Database from 'better-sqlite3'
import { getDatabase } from './database.js'
import { ALL_CREATE_STATEMENTS } from './schema.js'

const CURRENT_VERSION = 1

const MIGRATIONS: Record<number, (db: Database.Database) => void> = {
  1: (db: Database.Database) => {
    // Migration v1: Add progress tracking columns to import_tasks
    const stmts = [
      'ALTER TABLE import_tasks ADD COLUMN total_items INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE import_tasks ADD COLUMN processed_items INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE import_tasks ADD COLUMN failed_items INTEGER NOT NULL DEFAULT 0',
    ]
    for (const sql of stmts) {
      try {
        db.exec(sql)
      } catch {
        // Column may already exist if table was created with the new schema
      }
    }
  },
}

/** Initialize the database schema and run pending migrations. */
export function initializeDatabase(db?: Database.Database): void {
  const database = db ?? getDatabase()

  // Create all tables (includes new columns via CREATE TABLE IF NOT EXISTS)
  for (const sql of ALL_CREATE_STATEMENTS) {
    database.exec(sql)
  }

  // Ensure schema_version table exists
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_version (
      version INTEGER NOT NULL
    )
  `)

  // Read current version (0 if freshly created)
  const row = database.prepare('SELECT version FROM schema_version').get() as { version: number } | undefined
  const currentVersion = row?.version ?? 0

  // Run pending migrations
  for (let v = currentVersion + 1; v <= CURRENT_VERSION; v++) {
    const migration = MIGRATIONS[v]
    if (migration) {
      migration(database)
    }
  }

  // Persist the new version
  if (currentVersion < CURRENT_VERSION) {
    if (row) {
      database.prepare('UPDATE schema_version SET version = ?').run(CURRENT_VERSION)
    } else {
      database.prepare('INSERT INTO schema_version (version) VALUES (?)').run(CURRENT_VERSION)
    }
  }
}
