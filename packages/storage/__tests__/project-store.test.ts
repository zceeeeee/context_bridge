import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { ProjectStore } from '../src/stores/ProjectStore.js'
import { ProjectStatus } from '@context-bridge/core'

describe('ProjectStore', () => {
  let db: Database.Database
  let store: ProjectStore

  beforeEach(() => {
    db = new Database(':memory:')
    db.exec(`
      CREATE TABLE projects (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        related_conversations TEXT NOT NULL DEFAULT '[]',
        artifacts TEXT NOT NULL DEFAULT '[]'
      )
    `)
    store = new ProjectStore(db)
  })

  afterEach(() => { db.close() })

  it('should create and retrieve a project', () => {
    const proj = store.create({
      name: 'ESP32 LED Matrix',
      description: 'LED matrix project with ESP32',
      status: ProjectStatus.Active,
      relatedConversations: ['conv-1', 'conv-2'],
    })
    expect(proj.id).toBeDefined()
    expect(proj.name).toBe('ESP32 LED Matrix')
    expect(proj.conversationIds).toEqual(['conv-1', 'conv-2'])

    const retrieved = store.getById(proj.id)
    expect(retrieved).not.toBeNull()
    expect(retrieved!.name).toBe('ESP32 LED Matrix')
  })

  it('should get all projects', () => {
    store.create({ name: 'Project A', status: ProjectStatus.Active, relatedConversations: [] })
    store.create({ name: 'Project B', status: ProjectStatus.Archived, relatedConversations: [] })
    expect(store.getAll()).toHaveLength(2)
  })

  it('should filter by status', () => {
    store.create({ name: 'Active', status: ProjectStatus.Active, relatedConversations: [] })
    store.create({ name: 'Archived', status: ProjectStatus.Archived, relatedConversations: [] })
    store.create({ name: 'Active 2', status: ProjectStatus.Active, relatedConversations: [] })
    const active = store.getByStatus(ProjectStatus.Active)
    expect(active).toHaveLength(2)
  })

  it('should update a project', () => {
    const proj = store.create({ name: 'Old Name', status: ProjectStatus.Active, relatedConversations: [] })
    store.update(proj.id, { name: 'New Name' })
    const updated = store.getById(proj.id)
    expect(updated!.name).toBe('New Name')
  })

  it('should delete a project', () => {
    const proj = store.create({ name: 'To Delete', status: ProjectStatus.Active, relatedConversations: [] })
    expect(store.delete(proj.id)).toBe(true)
    expect(store.getById(proj.id)).toBeNull()
  })
})
