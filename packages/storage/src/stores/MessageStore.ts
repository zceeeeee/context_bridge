import type Database from 'better-sqlite3'
import type { Message, MessageBlock, Attachment } from '@context-bridge/core'
import { generateId, formatDate } from '@context-bridge/core'
import { getDatabase } from '../database.js'

interface MessageRow {
  id: string
  conversation_id: string
  role: string
  content: string
  created_at: string
  blocks: string
  attachments: string
}

export interface CreateMessageInput {
  conversationId: string
  role: Message['role']
  content: string
  blocks?: MessageBlock[]
  attachments?: Attachment[]
}

export interface UpdateMessageInput {
  content?: string
  blocks?: MessageBlock[]
  attachments?: Attachment[]
}

/** Store for managing message records in SQLite. */
export class MessageStore {
  private db: Database.Database

  constructor(db?: Database.Database) {
    this.db = db ?? getDatabase()
  }

  create(input: CreateMessageInput): Message {
    const id = generateId()
    const now = formatDate()

    this.db.prepare(`
      INSERT INTO messages (id, conversation_id, role, content, created_at, blocks, attachments)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.conversationId,
      input.role,
      input.content,
      now,
      JSON.stringify(input.blocks ?? []),
      JSON.stringify(input.attachments ?? []),
    )

    return this.getById(id)!
  }

  createBatch(inputs: CreateMessageInput[]): Message[] {
    const insert = this.db.prepare(`
      INSERT INTO messages (id, conversation_id, role, content, created_at, blocks, attachments)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)

    const results: Message[] = []

    const transaction = this.db.transaction((items: CreateMessageInput[]) => {
      for (const input of items) {
        const id = generateId()
        const now = formatDate()

        insert.run(
          id,
          input.conversationId,
          input.role,
          input.content,
          now,
          JSON.stringify(input.blocks ?? []),
          JSON.stringify(input.attachments ?? []),
        )

        results.push({
          id,
          conversationId: input.conversationId,
          role: input.role,
          content: input.content,
          blocks: input.blocks ?? [],
          attachments: input.attachments ?? [],
          createdAt: now,
        })
      }
    })

    transaction(inputs)
    return results
  }

  getById(id: string): Message | null {
    const row = this.db.prepare('SELECT * FROM messages WHERE id = ?').get(id) as MessageRow | undefined
    return row ? this.rowToEntity(row) : null
  }

  getByConversationId(conversationId: string): Message[] {
    const rows = this.db.prepare(
      'SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC',
    ).all(conversationId) as MessageRow[]

    return rows.map(row => this.rowToEntity(row))
  }

  getByConversationIdPaginated(conversationId: string, offset: number, limit: number): Message[] {
    const rows = this.db.prepare(
      'SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT ? OFFSET ?',
    ).all(conversationId, limit, offset) as MessageRow[]

    return rows.map(row => this.rowToEntity(row))
  }

  update(id: string, input: UpdateMessageInput): Message | null {
    const existing = this.getById(id)
    if (!existing) return null

    this.db.prepare(`
      UPDATE messages
      SET content = ?, blocks = ?, attachments = ?
      WHERE id = ?
    `).run(
      input.content ?? existing.content,
      JSON.stringify(input.blocks ?? existing.blocks),
      JSON.stringify(input.attachments ?? existing.attachments),
      id,
    )

    return this.getById(id)
  }

  delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM messages WHERE id = ?').run(id)
    return result.changes > 0
  }

  deleteByConversationId(conversationId: string): number {
    const result = this.db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(conversationId)
    return result.changes
  }

  countByConversationId(conversationId: string): number {
    const row = this.db.prepare(
      'SELECT COUNT(*) as count FROM messages WHERE conversation_id = ?',
    ).get(conversationId) as { count: number }
    return row.count
  }

  private rowToEntity(row: MessageRow): Message {
    return {
      id: row.id,
      conversationId: row.conversation_id,
      role: row.role as Message['role'],
      content: row.content,
      blocks: JSON.parse(row.blocks) as MessageBlock[],
      attachments: JSON.parse(row.attachments) as Attachment[],
      createdAt: row.created_at,
    }
  }
}
