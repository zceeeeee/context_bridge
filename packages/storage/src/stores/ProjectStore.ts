import type Database from 'better-sqlite3'
import type { Project, ProjectStatus } from '@context-bridge/core'
import { generateId, formatDate } from '@context-bridge/core'
import { getDatabase } from '../database.js'

interface ProjectRow {
  id: string
  name: string
  description: string | null
  status: string
  related_conversations: string
  artifacts: string
}

export interface CreateProjectInput {
  name: string
  description?: string
  status?: ProjectStatus
  relatedConversations?: string[]
  artifacts?: string[]
}

export interface UpdateProjectInput {
  name?: string
  description?: string
  status?: ProjectStatus
  relatedConversations?: string[]
  artifacts?: string[]
}

/** Store for managing project records in SQLite. */
export class ProjectStore {
  private db: Database.Database

  constructor(db?: Database.Database) {
    this.db = db ?? getDatabase()
  }

  create(input: CreateProjectInput): Project {
    const id = generateId()
    const now = formatDate()

    this.db.prepare(`
      INSERT INTO projects (id, name, description, status, related_conversations, artifacts)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.name,
      input.description ?? null,
      input.status ?? 'active',
      JSON.stringify(input.relatedConversations ?? []),
      JSON.stringify(input.artifacts ?? []),
    )

    return this.getById(id)!
  }

  getById(id: string): Project | null {
    const row = this.db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow | undefined
    return row ? this.rowToEntity(row) : null
  }

  getAll(): Project[] {
    const rows = this.db.prepare('SELECT * FROM projects ORDER BY name ASC').all() as ProjectRow[]
    return rows.map(row => this.rowToEntity(row))
  }

  getByStatus(status: ProjectStatus): Project[] {
    const rows = this.db.prepare(
      'SELECT * FROM projects WHERE status = ? ORDER BY name ASC',
    ).all(status) as ProjectRow[]
    return rows.map(row => this.rowToEntity(row))
  }

  getByConversationId(conversationId: string): Project[] {
    const all = this.getAll()
    return all.filter(p => p.conversationIds.includes(conversationId))
  }

  update(id: string, input: UpdateProjectInput): Project | null {
    const existing = this.getById(id)
    if (!existing) return null

    this.db.prepare(`
      UPDATE projects
      SET name = ?, description = ?, status = ?, related_conversations = ?, artifacts = ?
      WHERE id = ?
    `).run(
      input.name ?? existing.name,
      input.description ?? existing.description ?? null,
      input.status ?? existing.status,
      JSON.stringify(input.relatedConversations ?? existing.conversationIds),
      JSON.stringify(input.artifacts ?? existing.artifactIds),
      id,
    )

    return this.getById(id)
  }

  delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM projects WHERE id = ?').run(id)
    return result.changes > 0
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) as count FROM projects').get() as { count: number }
    return row.count
  }

  private rowToEntity(row: ProjectRow): Project {
    return {
      id: row.id,
      name: row.name,
      description: row.description ?? undefined,
      status: row.status as ProjectStatus,
      conversationIds: JSON.parse(row.related_conversations) as string[],
      artifactIds: JSON.parse(row.artifacts) as string[],
      tags: [],
      createdAt: '',
      updatedAt: '',
    }
  }
}
