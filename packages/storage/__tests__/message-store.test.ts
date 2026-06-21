import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { MessageStore } from '../src/stores/MessageStore.js'
import { ConversationStore } from '../src/stores/ConversationStore.js'
import { Platform } from '@context-bridge/core'

describe('MessageStore', () => {
  let db: Database.Database
  let messageStore: MessageStore
  let conversationStore: ConversationStore
  let conversationId: string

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
        attachments TEXT NOT NULL DEFAULT '[]',
        FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
      )
    `)
    conversationStore = new ConversationStore(db)
    messageStore = new MessageStore(db)
    const conv = conversationStore.create({ platform: Platform.ChatGPT, title: 'Test' })
    conversationId = conv.id
  })

  afterEach(() => { db.close() })

  it('should create and retrieve a message', () => {
    const msg = messageStore.create({
      conversationId,
      role: 'user',
      content: 'Hello world',
    })
    expect(msg.id).toBeDefined()
    expect(msg.content).toBe('Hello world')
    expect(msg.role).toBe('user')
    expect(msg.conversationId).toBe(conversationId)

    const retrieved = messageStore.getById(msg.id)
    expect(retrieved).not.toBeNull()
    expect(retrieved!.content).toBe('Hello world')
    expect(retrieved!.role).toBe('user')
  })

  it('should return null for non-existent message', () => {
    const result = messageStore.getById('non-existent-id')
    expect(result).toBeNull()
  })

  it('should batch create messages', () => {
    const messages = messageStore.createBatch([
      { conversationId, role: 'user', content: 'Question' },
      { conversationId, role: 'assistant', content: 'Answer' },
    ])
    expect(messages).toHaveLength(2)
    expect(messages[0].role).toBe('user')
    expect(messages[1].role).toBe('assistant')
  })

  it('should get messages by conversation ordered by created_at', () => {
    messageStore.createBatch([
      { conversationId, role: 'user', content: 'Q1' },
      { conversationId, role: 'assistant', content: 'A1' },
      { conversationId, role: 'user', content: 'Q2' },
    ])
    const msgs = messageStore.getByConversationId(conversationId)
    expect(msgs).toHaveLength(3)
    expect(msgs[0].content).toBe('Q1')
    expect(msgs[1].content).toBe('A1')
    expect(msgs[2].content).toBe('Q2')
  })

  it('should return empty array for conversation with no messages', () => {
    const msgs = messageStore.getByConversationId(conversationId)
    expect(msgs).toHaveLength(0)
  })

  it('should get paginated messages', () => {
    messageStore.createBatch([
      { conversationId, role: 'user', content: 'Q1' },
      { conversationId, role: 'assistant', content: 'A1' },
      { conversationId, role: 'user', content: 'Q2' },
      { conversationId, role: 'assistant', content: 'A2' },
      { conversationId, role: 'user', content: 'Q3' },
    ])

    const page1 = messageStore.getByConversationIdPaginated(conversationId, 0, 2)
    expect(page1).toHaveLength(2)
    expect(page1[0].content).toBe('Q1')
    expect(page1[1].content).toBe('A1')

    const page2 = messageStore.getByConversationIdPaginated(conversationId, 2, 2)
    expect(page2).toHaveLength(2)
    expect(page2[0].content).toBe('Q2')
    expect(page2[1].content).toBe('A2')

    const page3 = messageStore.getByConversationIdPaginated(conversationId, 4, 2)
    expect(page3).toHaveLength(1)
    expect(page3[0].content).toBe('Q3')
  })

  it('should update message content', () => {
    const msg = messageStore.create({
      conversationId,
      role: 'user',
      content: 'Original content',
    })

    const updated = messageStore.update(msg.id, { content: 'Updated content' })
    expect(updated).not.toBeNull()
    expect(updated!.content).toBe('Updated content')
    expect(updated!.role).toBe('user')
  })

  it('should return null when updating non-existent message', () => {
    const result = messageStore.update('non-existent-id', { content: 'x' })
    expect(result).toBeNull()
  })

  it('should delete a single message', () => {
    const msg = messageStore.create({
      conversationId,
      role: 'user',
      content: 'To be deleted',
    })
    expect(messageStore.delete(msg.id)).toBe(true)
    expect(messageStore.getById(msg.id)).toBeNull()
  })

  it('should return false when deleting non-existent message', () => {
    expect(messageStore.delete('non-existent-id')).toBe(false)
  })

  it('should delete messages by conversation and return count of deleted rows', () => {
    messageStore.createBatch([
      { conversationId, role: 'user', content: 'Q1' },
      { conversationId, role: 'assistant', content: 'A1' },
    ])
    const deleted = messageStore.deleteByConversationId(conversationId)
    expect(deleted).toBe(2)
    expect(messageStore.getByConversationId(conversationId)).toHaveLength(0)
  })

  it('should count messages by conversation', () => {
    messageStore.createBatch([
      { conversationId, role: 'user', content: 'Q1' },
      { conversationId, role: 'assistant', content: 'A1' },
    ])
    expect(messageStore.countByConversationId(conversationId)).toBe(2)
  })

  it('should count zero for conversation with no messages', () => {
    expect(messageStore.countByConversationId(conversationId)).toBe(0)
  })

  it('should store and retrieve message blocks', () => {
    const msg = messageStore.create({
      conversationId,
      role: 'assistant',
      content: 'Here is some code',
      blocks: [
        { id: 'b1', type: 'text' as any, content: 'Explanation' },
        { id: 'b2', type: 'code' as any, content: 'console.log("hi")', language: 'javascript' },
      ],
    })

    const retrieved = messageStore.getById(msg.id)!
    expect(retrieved.blocks).toHaveLength(2)
    expect(retrieved.blocks[0].content).toBe('Explanation')
    expect(retrieved.blocks[1].language).toBe('javascript')
  })

  it('should store and retrieve attachments', () => {
    const msg = messageStore.create({
      conversationId,
      role: 'user',
      content: 'See attached',
      attachments: [
        { id: 'a1', filename: 'image.png', mimeType: 'image/png', size: 1024 },
      ],
    })

    const retrieved = messageStore.getById(msg.id)!
    expect(retrieved.attachments).toHaveLength(1)
    expect(retrieved.attachments[0].filename).toBe('image.png')
    expect(retrieved.attachments[0].size).toBe(1024)
  })

  it('should default blocks and attachments to empty arrays', () => {
    const msg = messageStore.create({
      conversationId,
      role: 'user',
      content: 'Plain text',
    })
    expect(msg.blocks).toEqual([])
    expect(msg.attachments).toEqual([])
  })
})
