import type Database from 'better-sqlite3'
import type { Conversation, Platform, RawStatus } from '@context-bridge/core'
import { generateId, formatDate } from '@context-bridge/core'
import { getDatabase } from '../database.js'

interface ConversationRow {
  id: string
  platform: string
  title: string
  created_at: string
  updated_at: string
  source_uri: string | null
  tags: string
  summary: string | null
  raw_status: string
}

export interface CreateConversationInput {
  platform: Platform
  title: string
  summary?: string
  tags?: string[]
  sourceUri?: string
  rawStatus?: RawStatus
}

export interface UpdateConversationInput {
  title?: string
  summary?: string
  tags?: string[]
  sourceUri?: string
  rawStatus?: RawStatus
}

/** Store for managing conversation records in SQLite. */
export class ConversationStore {
  private db: Database.Database

  constructor(db?: Database.Database) {
    this.db = db ?? getDatabase()
  }

  create(input: CreateConversationInput): Conversation {
    const id = generateId()
    const now = formatDate()

    this.db.prepare(`
      INSERT INTO conversations (id, platform, title, created_at, updated_at, source_uri, tags, summary, raw_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.platform,
      input.title,
      now,
      now,
      input.sourceUri ?? null,
      JSON.stringify(input.tags ?? []),
      input.summary ?? null,
      input.rawStatus ?? 'pending',
    )

    return this.getById(id)!
  }

  getById(id: string): Conversation | null {
    const row = this.db.prepare('SELECT * FROM conversations WHERE id = ?').get(id) as ConversationRow | undefined
    return row ? this.rowToEntity(row) : null
  }

  getAll(): Conversation[] {
    const rows = this.db.prepare('SELECT * FROM conversations ORDER BY updated_at DESC').all() as ConversationRow[]
    return rows.map(row => this.rowToEntity(row))
  }

  getByPlatform(platform: Platform): Conversation[] {
    const rows = this.db.prepare('SELECT * FROM conversations WHERE platform = ? ORDER BY updated_at DESC').all(platform) as ConversationRow[]
    return rows.map(row => this.rowToEntity(row))
  }

  getByTag(tag: string): Conversation[] {
    const rows = this.db.prepare('SELECT * FROM conversations ORDER BY updated_at DESC').all() as ConversationRow[]
    return rows
      .map(row => this.rowToEntity(row))
      .filter(conv => conv.tags.includes(tag))
  }

  getRecentlyUpdated(limit: number): Conversation[] {
    const rows = this.db.prepare('SELECT * FROM conversations ORDER BY updated_at DESC LIMIT ?').all(limit) as ConversationRow[]
    return rows.map(row => this.rowToEntity(row))
  }

  update(id: string, input: UpdateConversationInput): Conversation | null {
    const existing = this.getById(id)
    if (!existing) return null

    const now = formatDate()

    this.db.prepare(`
      UPDATE conversations
      SET title = ?, summary = ?, tags = ?, source_uri = ?, raw_status = ?, updated_at = ?
      WHERE id = ?
    `).run(
      input.title ?? existing.title,
      input.summary ?? existing.summary ?? null,
      JSON.stringify(input.tags ?? existing.tags),
      input.sourceUri ?? existing.sourceUri ?? null,
      input.rawStatus ?? existing.rawStatus ?? 'pending',
      now,
      id,
    )

    return this.getById(id)
  }

  delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM conversations WHERE id = ?').run(id)
    return result.changes > 0
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) as count FROM conversations').get() as { count: number }
    return row.count
  }

  private rowToEntity(row: ConversationRow): Conversation {
    return {
      id: row.id,
      platform: row.platform as Conversation['platform'],
      title: row.title,
      summary: row.summary ?? undefined,
      tags: JSON.parse(row.tags) as string[],
      messageCount: 0,
      sourceUri: row.source_uri ?? undefined,
      rawStatus: (row.raw_status ?? 'pending') as RawStatus,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      importedAt: row.created_at,
    }
  }
}
