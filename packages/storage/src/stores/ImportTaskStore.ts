import type Database from 'better-sqlite3'
import { ImportStatus } from '@context-bridge/core'
import type { ImportTask, Platform, ImportError } from '@context-bridge/core'
import { generateId, formatDate } from '@context-bridge/core'
import { getDatabase } from '../database.js'

interface ImportTaskRow {
  id: string
  platform: string
  source_type: string
  source_path: string
  status: string
  error_message: string | null
  total_items: number
  processed_items: number
  failed_items: number
  created_at: string
  completed_at: string | null
}

export interface CreateImportTaskInput {
  platform: Platform
  sourceType: string
  sourcePath: string
  totalItems?: number
  processedItems?: number
  failedItems?: number
}

export interface UpdateImportTaskInput {
  status?: ImportStatus
  errorMessage?: string
  completedAt?: string
  totalItems?: number
  processedItems?: number
  failedItems?: number
}

/** Store for managing import task records in SQLite. */
export class ImportTaskStore {
  private db: Database.Database

  constructor(db?: Database.Database) {
    this.db = db ?? getDatabase()
  }

  create(input: CreateImportTaskInput): ImportTask {
    const id = generateId()
    const now = formatDate()

    this.db.prepare(`
      INSERT INTO import_tasks (id, platform, source_type, source_path, status, error_message, total_items, processed_items, failed_items, created_at, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.platform,
      input.sourceType,
      input.sourcePath,
      ImportStatus.Pending,
      null,
      input.totalItems ?? 0,
      input.processedItems ?? 0,
      input.failedItems ?? 0,
      now,
      null,
    )

    return this.getById(id)!
  }

  getById(id: string): ImportTask | null {
    const row = this.db.prepare('SELECT * FROM import_tasks WHERE id = ?').get(id) as ImportTaskRow | undefined
    return row ? this.rowToEntity(row) : null
  }

  getAll(): ImportTask[] {
    const rows = this.db.prepare('SELECT * FROM import_tasks ORDER BY created_at DESC').all() as ImportTaskRow[]
    return rows.map(row => this.rowToEntity(row))
  }

  getByStatus(status: ImportStatus): ImportTask[] {
    const rows = this.db.prepare(
      'SELECT * FROM import_tasks WHERE status = ? ORDER BY created_at DESC',
    ).all(status) as ImportTaskRow[]
    return rows.map(row => this.rowToEntity(row))
  }

  getByPlatform(platform: Platform): ImportTask[] {
    const rows = this.db.prepare(
      'SELECT * FROM import_tasks WHERE platform = ? ORDER BY created_at DESC',
    ).all(platform) as ImportTaskRow[]
    return rows.map(row => this.rowToEntity(row))
  }

  update(id: string, input: UpdateImportTaskInput): ImportTask | null {
    const existing = this.getById(id)
    if (!existing) return null

    this.db.prepare(`
      UPDATE import_tasks
      SET status = ?, error_message = ?, completed_at = ?, total_items = ?, processed_items = ?, failed_items = ?
      WHERE id = ?
    `).run(
      input.status ?? existing.status,
      input.errorMessage ?? null,
      input.completedAt ?? existing.completedAt ?? null,
      input.totalItems ?? existing.totalItems,
      input.processedItems ?? existing.processedItems,
      input.failedItems ?? existing.failedItems,
      id,
    )

    return this.getById(id)
  }

  markRunning(id: string): ImportTask | null {
    return this.update(id, { status: ImportStatus.Running })
  }

  markCompleted(id: string): ImportTask | null {
    return this.update(id, {
      status: ImportStatus.Completed,
      completedAt: formatDate(),
    })
  }

  markFailed(id: string, errorMessage: string): ImportTask | null {
    return this.update(id, {
      status: ImportStatus.Failed,
      errorMessage,
      completedAt: formatDate(),
    })
  }

  delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM import_tasks WHERE id = ?').run(id)
    return result.changes > 0
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) as count FROM import_tasks').get() as { count: number }
    return row.count
  }

  private rowToEntity(row: ImportTaskRow): ImportTask {
    const errors: ImportError[] = row.error_message
      ? [{ itemIndex: 0, message: row.error_message }]
      : []

    return {
      id: row.id,
      platform: row.platform as Platform,
      status: row.status as ImportStatus,
      source: row.source_path,
      totalItems: row.total_items,
      processedItems: row.processed_items,
      failedItems: row.failed_items,
      errors,
      startedAt: row.created_at,
      completedAt: row.completed_at ?? undefined,
    }
  }
}
