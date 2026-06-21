import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { initializeFTS, searchConversations, searchMessages, reindex } from '../src/fts.js'

describe('Full Text Search', () => {
  let db: Database.Database

  beforeEach(() => {
    db = new Database(':memory:')
    db.exec(`
      CREATE TABLE conversations (
        id TEXT PRIMARY KEY, platform TEXT NOT NULL, title TEXT NOT NULL,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
        source_uri TEXT, tags TEXT NOT NULL DEFAULT '[]',
        summary TEXT, raw_status TEXT NOT NULL DEFAULT 'pending'
      )
    `)
    db.exec(`
      CREATE TABLE messages (
        id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL,
        role TEXT NOT NULL, content TEXT NOT NULL,
        created_at TEXT NOT NULL, blocks TEXT NOT NULL DEFAULT '[]',
        attachments TEXT NOT NULL DEFAULT '[]'
      )
    `)
    db.exec(`
      CREATE TABLE memories (
        id TEXT PRIMARY KEY, type TEXT NOT NULL,
        confidence REAL NOT NULL DEFAULT 0, content TEXT NOT NULL,
        source_conversations TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      )
    `)

    // Insert test data
    db.prepare(`INSERT INTO conversations (id, platform, title, created_at, updated_at, tags)
      VALUES ('c1', 'chatgpt', 'ESP32 LED Design', '2024-01-01', '2024-01-01', '[]')`).run()
    db.prepare(`INSERT INTO conversations (id, platform, title, created_at, updated_at, tags)
      VALUES ('c2', 'claude', 'Python Tutorial', '2024-01-02', '2024-01-02', '[]')`).run()
    db.prepare(`INSERT INTO messages (id, conversation_id, role, content, created_at)
      VALUES ('m1', 'c1', 'user', 'Help me design ESP32 LED pins', '2024-01-01')`).run()
    db.prepare(`INSERT INTO messages (id, conversation_id, role, content, created_at)
      VALUES ('m2', 'c1', 'assistant', 'Use GPIO 2, 4, 5 for LEDs', '2024-01-01')`).run()
    db.prepare(`INSERT INTO messages (id, conversation_id, role, content, created_at)
      VALUES ('m3', 'c2', 'user', 'Teach me Python basics', '2024-01-02')`).run()

    initializeFTS(db)
    reindex(db)
  })

  afterEach(() => { db.close() })

  it('should search conversations by title', () => {
    const results = searchConversations({ query: 'ESP32' }, db)
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].item.title).toContain('ESP32')
  })

  it('should search messages by content', () => {
    const results = searchMessages({ query: 'GPIO' }, db)
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].item.content).toContain('GPIO')
  })

  it('should return empty for no matches', () => {
    const results = searchConversations({ query: 'nonexistent' }, db)
    expect(results).toHaveLength(0)
  })

  it('should respect limit parameter', () => {
    const results = searchConversations({ query: 'ESP32', limit: 1 }, db)
    expect(results.length).toBeLessThanOrEqual(1)
  })

  it('should reindex all data', () => {
    const counts = reindex(db)
    expect(counts.conversations).toBe(2)
    expect(counts.messages).toBe(3)
  })
})
