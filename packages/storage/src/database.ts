import Database from 'better-sqlite3'
import { existsSync, mkdirSync } from 'fs'
import { dirname, resolve } from 'path'

let db: Database.Database | null = null

/** Get or create the singleton SQLite database connection. */
export function getDatabase(dbPath?: string): Database.Database {
  if (db) return db

  const resolvedPath = dbPath ?? resolve(process.cwd(), 'data', 'context-bridge.db')
  const dir = dirname(resolvedPath)

  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }

  db = new Database(resolvedPath)

  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('busy_timeout = 5000')

  return db
}

/** Close the singleton database connection. */
export function closeDatabase(): void {
  if (db) {
    db.close()
    db = null
  }
}

/** Close and reset the singleton database connection. */
export function resetDatabase(): void {
  closeDatabase()
}
