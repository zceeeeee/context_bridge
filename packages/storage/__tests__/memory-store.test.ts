import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { MemoryStore } from '../src/stores/MemoryStore.js'
import { MemoryType } from '@context-bridge/core'

describe('MemoryStore', () => {
  let db: Database.Database
  let store: MemoryStore

  beforeEach(() => {
    db = new Database(':memory:')
    db.exec(`
      CREATE TABLE memories (
        id TEXT PRIMARY KEY, type TEXT NOT NULL,
        confidence REAL NOT NULL DEFAULT 0, content TEXT NOT NULL,
        source_conversations TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      )
    `)
    store = new MemoryStore(db)
  })

  afterEach(() => { db.close() })

  it('should create and retrieve a memory', () => {
    const mem = store.create({
      type: MemoryType.Preference,
      content: 'User prefers concise answers',
      confidence: 0.9,
      sourceConversations: ['conv-1'],
    })
    expect(mem.id).toBeDefined()
    expect(mem.type).toBe(MemoryType.Preference)
    expect(mem.content).toBe('User prefers concise answers')
    expect(mem.confidence).toBe(0.9)

    const retrieved = store.getById(mem.id)
    expect(retrieved).not.toBeNull()
    expect(retrieved!.content).toBe('User prefers concise answers')
  })

  it('should get all memories', () => {
    store.create({ type: MemoryType.Preference, content: 'Pref 1', confidence: 0.8, sourceConversations: [] })
    store.create({ type: MemoryType.Skill, content: 'Skill 1', confidence: 0.7, sourceConversations: [] })
    const all = store.getAll()
    expect(all).toHaveLength(2)
  })

  it('should filter by type', () => {
    store.create({ type: MemoryType.Preference, content: 'Pref 1', confidence: 0.8, sourceConversations: [] })
    store.create({ type: MemoryType.Skill, content: 'Skill 1', confidence: 0.7, sourceConversations: [] })
    store.create({ type: MemoryType.Preference, content: 'Pref 2', confidence: 0.9, sourceConversations: [] })
    const prefs = store.getByType(MemoryType.Preference)
    expect(prefs).toHaveLength(2)
  })

  it('should delete a memory', () => {
    const mem = store.create({ type: MemoryType.Decision, content: 'Use SQLite', confidence: 1, sourceConversations: [] })
    expect(store.delete(mem.id)).toBe(true)
    expect(store.getById(mem.id)).toBeNull()
  })

  it('should count memories', () => {
    store.create({ type: MemoryType.Preference, content: 'P1', confidence: 0.5, sourceConversations: [] })
    store.create({ type: MemoryType.Skill, content: 'S1', confidence: 0.5, sourceConversations: [] })
    expect(store.count()).toBe(2)
  })
})
