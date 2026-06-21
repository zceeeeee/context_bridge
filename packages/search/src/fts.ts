import type Database from 'better-sqlite3'
import type { Conversation, Message, Memory, Platform, MemoryType } from '@context-bridge/core'
import { getDatabase } from '@context-bridge/storage'
import { createLogger } from '@context-bridge/shared'

const logger = createLogger('fts')

// ==================== FTS5 Schema ====================

const CREATE_CONVERSATIONS_FTS = `
CREATE VIRTUAL TABLE IF NOT EXISTS conversations_fts USING fts5(
  title,
  summary,
  tags,
  content='conversations',
  content_rowid='rowid',
  tokenize='unicode61'
)`

const CREATE_MESSAGES_FTS = `
CREATE VIRTUAL TABLE IF NOT EXISTS messages_fts USING fts5(
  content,
  content='messages',
  content_rowid='rowid',
  tokenize='unicode61'
)`

const CREATE_MEMORIES_FTS = `
CREATE VIRTUAL TABLE IF NOT EXISTS memories_fts USING fts5(
  content,
  content='memories',
  content_rowid='rowid',
  tokenize='unicode61'
)`

// ==================== Triggers ====================

const CREATE_CONVERSATION_TRIGGERS = `
CREATE TRIGGER IF NOT EXISTS conversations_ai AFTER INSERT ON conversations BEGIN
  INSERT INTO conversations_fts(rowid, title, summary, tags)
  VALUES (new.rowid, new.title, new.summary, new.tags);
END;

CREATE TRIGGER IF NOT EXISTS conversations_ad AFTER DELETE ON conversations BEGIN
  INSERT INTO conversations_fts(conversations_fts, rowid, title, summary, tags)
  VALUES ('delete', old.rowid, old.title, old.summary, old.tags);
END;

CREATE TRIGGER IF NOT EXISTS conversations_au AFTER UPDATE ON conversations BEGIN
  INSERT INTO conversations_fts(conversations_fts, rowid, title, summary, tags)
  VALUES ('delete', old.rowid, old.title, old.summary, old.tags);
  INSERT INTO conversations_fts(rowid, title, summary, tags)
  VALUES (new.rowid, new.title, new.summary, new.tags);
END;
`

const CREATE_MESSAGE_TRIGGERS = `
CREATE TRIGGER IF NOT EXISTS messages_ai AFTER INSERT ON messages BEGIN
  INSERT INTO messages_fts(rowid, content)
  VALUES (new.rowid, new.content);
END;

CREATE TRIGGER IF NOT EXISTS messages_ad AFTER DELETE ON messages BEGIN
  INSERT INTO messages_fts(messages_fts, rowid, content)
  VALUES ('delete', old.rowid, old.content);
END;

CREATE TRIGGER IF NOT EXISTS messages_au AFTER UPDATE ON messages BEGIN
  INSERT INTO messages_fts(messages_fts, rowid, content)
  VALUES ('delete', old.rowid, old.content);
  INSERT INTO messages_fts(rowid, content)
  VALUES (new.rowid, new.content);
END;
`

const CREATE_MEMORY_TRIGGERS = `
CREATE TRIGGER IF NOT EXISTS memories_ai AFTER INSERT ON memories BEGIN
  INSERT INTO memories_fts(rowid, content)
  VALUES (new.rowid, new.content);
END;

CREATE TRIGGER IF NOT EXISTS memories_ad AFTER DELETE ON memories BEGIN
  INSERT INTO memories_fts(memories_fts, rowid, content)
  VALUES ('delete', old.rowid, old.content);
END;

CREATE TRIGGER IF NOT EXISTS memories_au AFTER UPDATE ON memories BEGIN
  INSERT INTO memories_fts(memories_fts, rowid, content)
  VALUES ('delete', old.rowid, old.content);
  INSERT INTO memories_fts(rowid, content)
  VALUES (new.rowid, new.content);
END;
`

// ==================== Initialization ====================

/** Initialize FTS5 virtual tables and triggers for full-text search. */
export function initializeFTS(db?: Database.Database): void {
  const database = db ?? getDatabase()

  database.exec(CREATE_CONVERSATIONS_FTS)
  database.exec(CREATE_MESSAGES_FTS)
  database.exec(CREATE_MEMORIES_FTS)

  // Only create triggers if conversations table has rowid (it uses TEXT PRIMARY KEY)
  // We need to use the internal rowid from SQLite
  // Since our tables use TEXT PRIMARY KEY, we need to handle this carefully
  // The triggers reference new.rowid which is the internal SQLite rowid
  try {
    database.exec(CREATE_CONVERSATION_TRIGGERS)
    database.exec(CREATE_MESSAGE_TRIGGERS)
    database.exec(CREATE_MEMORY_TRIGGERS)
  } catch (err) {
    logger.warn({ error: err }, 'Failed to create FTS triggers')
  }
}

// ==================== Search Result Types ====================

export interface SearchResult<T> {
  item: T
  rank: number
  snippet: string
}

export interface SearchOptions {
  query: string
  limit?: number
  offset?: number
  platform?: Platform
  type?: MemoryType
}

// ==================== Search Functions ====================

interface ConversationFTSRow {
  id: string
  platform: string
  title: string
  created_at: string
  updated_at: string
  source_uri: string | null
  tags: string
  summary: string | null
  raw_status: string
  rank: number
  snippet: string
}

/** Search conversations using FTS5 full-text search. */
export function searchConversations(
  options: SearchOptions,
  db?: Database.Database,
): SearchResult<Conversation>[] {
  const database = db ?? getDatabase()
  const { query, limit = 20, offset = 0, platform } = options

  if (!query.trim()) return []

  let sql = `
    SELECT c.*, fts.rank, snippet(conversations_fts, 0, '<mark>', '</mark>', '...', 32) as snippet
    FROM conversations_fts fts
    JOIN conversations c ON c.rowid = fts.rowid
    WHERE conversations_fts MATCH ?
  `
  const params: unknown[] = [query]

  if (platform) {
    sql += ` AND c.platform = ?`
    params.push(platform)
  }

  sql += ` ORDER BY fts.rank LIMIT ? OFFSET ?`
  params.push(limit, offset)

  try {
    const rows = database.prepare(sql).all(...params) as ConversationFTSRow[]
    return rows.map((row) => ({
      item: rowToConversation(row),
      rank: row.rank,
      snippet: row.snippet,
    }))
  } catch (err) {
    logger.error({ error: err, query: options.query }, 'FTS search conversations failed')
    return []
  }
}

interface MessageFTSRow {
  id: string
  conversation_id: string
  role: string
  content: string
  created_at: string
  blocks: string
  attachments: string
  rank: number
  snippet: string
}

/** Search messages using FTS5 full-text search. */
export function searchMessages(
  options: SearchOptions,
  db?: Database.Database,
): SearchResult<Message>[] {
  const database = db ?? getDatabase()
  const { query, limit = 20, offset = 0 } = options

  if (!query.trim()) return []

  const sql = `
    SELECT m.*, fts.rank, snippet(messages_fts, 0, '<mark>', '</mark>', '...', 32) as snippet
    FROM messages_fts fts
    JOIN messages m ON m.rowid = fts.rowid
    WHERE messages_fts MATCH ?
    ORDER BY fts.rank
    LIMIT ? OFFSET ?
  `

  try {
    const rows = database.prepare(sql).all(query, limit, offset) as MessageFTSRow[]
    return rows.map((row) => ({
      item: rowToMessage(row),
      rank: row.rank,
      snippet: row.snippet,
    }))
  } catch (err) {
    logger.error({ error: err, query: options.query }, 'FTS search messages failed')
    return []
  }
}

interface MemoryFTSRow {
  id: string
  type: string
  confidence: number
  content: string
  source_conversations: string
  updated_at: string
  rank: number
  snippet: string
}

/** Search memories using FTS5 full-text search. */
export function searchMemories(
  options: SearchOptions,
  db?: Database.Database,
): SearchResult<Memory>[] {
  const database = db ?? getDatabase()
  const { query, limit = 20, offset = 0, type } = options

  if (!query.trim()) return []

  let sql = `
    SELECT mem.*, fts.rank, snippet(memories_fts, 0, '<mark>', '</mark>', '...', 32) as snippet
    FROM memories_fts fts
    JOIN memories mem ON mem.rowid = fts.rowid
    WHERE memories_fts MATCH ?
  `
  const params: unknown[] = [query]

  if (type) {
    sql += ` AND mem.type = ?`
    params.push(type)
  }

  sql += ` ORDER BY fts.rank LIMIT ? OFFSET ?`
  params.push(limit, offset)

  try {
    const rows = database.prepare(sql).all(...params) as MemoryFTSRow[]
    return rows.map((row) => ({
      item: rowToMemory(row),
      rank: row.rank,
      snippet: row.snippet,
    }))
  } catch (err) {
    logger.error({ error: err, query: options.query }, 'FTS search memories failed')
    return []
  }
}

// ==================== Reindex ====================

/** Drop and rebuild all FTS5 indexes from source tables. */
export function reindex(db?: Database.Database): { conversations: number; messages: number; memories: number } {
  const database = db ?? getDatabase()

  // Drop and recreate FTS tables
  database.exec('DROP TABLE IF EXISTS conversations_fts')
  database.exec('DROP TABLE IF EXISTS messages_fts')
  database.exec('DROP TABLE IF EXISTS memories_fts')

  database.exec(CREATE_CONVERSATIONS_FTS)
  database.exec(CREATE_MESSAGES_FTS)
  database.exec(CREATE_MEMORIES_FTS)

  // Rebuild from source tables
  const convCount = database.prepare('SELECT COUNT(*) as c FROM conversations').get() as { c: number }
  const msgCount = database.prepare('SELECT COUNT(*) as c FROM messages').get() as { c: number }
  const memCount = database.prepare('SELECT COUNT(*) as c FROM memories').get() as { c: number }

  database.exec(`
    INSERT INTO conversations_fts(rowid, title, summary, tags)
    SELECT rowid, title, summary, tags FROM conversations
  `)

  database.exec(`
    INSERT INTO messages_fts(rowid, content)
    SELECT rowid, content FROM messages
  `)

  database.exec(`
    INSERT INTO memories_fts(rowid, content)
    SELECT rowid, content FROM memories
  `)

  return {
    conversations: convCount.c,
    messages: msgCount.c,
    memories: memCount.c,
  }
}

// ==================== Row Mappers ====================

function rowToConversation(row: ConversationFTSRow): Conversation {
  return {
    id: row.id,
    platform: row.platform as Conversation['platform'],
    title: row.title,
    summary: row.summary ?? undefined,
    tags: JSON.parse(row.tags) as string[],
    messageCount: 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    importedAt: row.created_at,
  }
}

function rowToMessage(row: MessageFTSRow): Message {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role as Message['role'],
    content: row.content,
    blocks: JSON.parse(row.blocks),
    attachments: JSON.parse(row.attachments),
    createdAt: row.created_at,
  }
}

function rowToMemory(row: MemoryFTSRow): Memory {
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
