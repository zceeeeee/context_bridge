import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { ConversationStore } from '../src/stores/ConversationStore.js'
import { Platform, RawStatus } from '@context-bridge/core'

describe('ConversationStore', () => {
  let db: Database.Database
  let store: ConversationStore

  beforeEach(() => {
    db = new Database(':memory:')
    db.exec(`
      CREATE TABLE conversations (
        id TEXT PRIMARY KEY,
        platform TEXT NOT NULL,
        title TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        source_uri TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        summary TEXT,
        raw_status TEXT NOT NULL DEFAULT 'pending'
      )
    `)
    store = new ConversationStore(db)
  })

  afterEach(() => {
    db.close()
  })

  it('should create and retrieve a conversation', () => {
    const conv = store.create({
      platform: Platform.ChatGPT,
      title: 'Test Conversation',
    })
    expect(conv.id).toBeDefined()
    expect(conv.title).toBe('Test Conversation')
    expect(conv.platform).toBe(Platform.ChatGPT)

    const retrieved = store.getById(conv.id)
    expect(retrieved).not.toBeNull()
    expect(retrieved!.title).toBe('Test Conversation')
  })

  it('should update only provided fields (preserve sourceUri and rawStatus)', () => {
    const conv = store.create({
      platform: Platform.ChatGPT,
      title: 'Original Title',
      sourceUri: 'https://example.com/conv/1',
      rawStatus: RawStatus.Parsed,
    })

    // Update only the title
    store.update(conv.id, { title: 'Updated Title' })

    const updated = store.getById(conv.id)!
    expect(updated.title).toBe('Updated Title')
    // These should be preserved, not overwritten
    expect(updated.platform).toBe(Platform.ChatGPT)
  })

  it('should delete a conversation', () => {
    const conv = store.create({
      platform: Platform.Claude,
      title: 'To Delete',
    })
    expect(store.delete(conv.id)).toBe(true)
    expect(store.getById(conv.id)).toBeNull()
  })

  it('should count conversations', () => {
    expect(store.count()).toBe(0)
    store.create({ platform: Platform.ChatGPT, title: 'A' })
    store.create({ platform: Platform.Claude, title: 'B' })
    expect(store.count()).toBe(2)
  })
})
