import type Database from 'better-sqlite3'
import type { Memory, MemoryType } from '@context-bridge/core'
import { generateId, formatDate } from '@context-bridge/core'
import { getDatabase } from '../database.js'

interface MemoryRow {
  id: string
  type: string
  confidence: number
  content: string
  source_conversations: string
  updated_at: string
}

export interface CreateMemoryInput {
  type: MemoryType
  content: string
  confidence?: number
  sourceConversations?: string[]
}

export interface UpdateMemoryInput {
  content?: string
  confidence?: number
  sourceConversations?: string[]
}

/** Store for managing extracted memory records in SQLite. */
export class MemoryStore {
  private db: Database.Database

  constructor(db?: Database.Database) {
    this.db = db ?? getDatabase()
  }

  create(input: CreateMemoryInput): Memory {
    const id = generateId()
    const now = formatDate()

    this.db.prepare(`
      INSERT INTO memories (id, type, confidence, content, source_conversations, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.type,
      input.confidence ?? 0,
      input.content,
      JSON.stringify(input.sourceConversations ?? []),
      now,
    )

    return this.getById(id)!
  }

  getById(id: string): Memory | null {
    const row = this.db.prepare('SELECT * FROM memories WHERE id = ?').get(id) as MemoryRow | undefined
    return row ? this.rowToEntity(row) : null
  }

  getAll(): Memory[] {
    const rows = this.db.prepare('SELECT * FROM memories ORDER BY updated_at DESC').all() as MemoryRow[]
    return rows.map(row => this.rowToEntity(row))
  }

  getByType(type: MemoryType): Memory[] {
    const rows = this.db.prepare(
      'SELECT * FROM memories WHERE type = ? ORDER BY confidence DESC',
    ).all(type) as MemoryRow[]
    return rows.map(row => this.rowToEntity(row))
  }

  getByMinConfidence(minConfidence: number): Memory[] {
    const rows = this.db.prepare(
      'SELECT * FROM memories WHERE confidence >= ? ORDER BY confidence DESC',
    ).all(minConfidence) as MemoryRow[]
    return rows.map(row => this.rowToEntity(row))
  }

  update(id: string, input: UpdateMemoryInput): Memory | null {
    const existing = this.getById(id)
    if (!existing) return null

    const now = formatDate()

    this.db.prepare(`
      UPDATE memories
      SET content = ?, confidence = ?, source_conversations = ?, updated_at = ?
      WHERE id = ?
    `).run(
      input.content ?? existing.content,
      input.confidence ?? existing.confidence,
      JSON.stringify(input.sourceConversations ?? []),
      now,
      id,
    )

    return this.getById(id)
  }

  delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM memories WHERE id = ?').run(id)
    return result.changes > 0
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) as count FROM memories').get() as { count: number }
    return row.count
  }

  private rowToEntity(row: MemoryRow): Memory {
    const sourceConversations = JSON.parse(row.source_conversations) as string[]
    return {
      id: row.id,
      type: row.type as MemoryType,
      content: row.content,
      confidence: row.confidence,
      source: sourceConversations[0] ?? '',
      sourceConversations,
      conversationId: sourceConversations[0] ?? undefined,
      createdAt: row.updated_at,
      updatedAt: row.updated_at,
    }
  }
}
