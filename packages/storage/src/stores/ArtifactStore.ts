import type Database from 'better-sqlite3'
import type { Artifact } from '@context-bridge/core'
import { generateId, formatDate } from '@context-bridge/core'
import { getDatabase } from '../database.js'

interface ArtifactRow {
  id: string
  type: string
  name: string
  source: string | null
  linked_project: string | null
  file_path: string | null
}

export interface CreateArtifactInput {
  type: string
  name: string
  source?: string
  linkedProject?: string
  filePath?: string
}

export interface UpdateArtifactInput {
  type?: string
  name?: string
  source?: string
  linkedProject?: string
  filePath?: string
}

/** Store for managing artifact records in SQLite. */
export class ArtifactStore {
  private db: Database.Database

  constructor(db?: Database.Database) {
    this.db = db ?? getDatabase()
  }

  create(input: CreateArtifactInput): Artifact {
    const id = generateId()

    this.db.prepare(`
      INSERT INTO artifacts (id, type, name, source, linked_project, file_path)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.type,
      input.name,
      input.source ?? null,
      input.linkedProject ?? null,
      input.filePath ?? null,
    )

    return this.getById(id)!
  }

  getById(id: string): Artifact | null {
    const row = this.db.prepare('SELECT * FROM artifacts WHERE id = ?').get(id) as ArtifactRow | undefined
    return row ? this.rowToEntity(row) : null
  }

  getAll(): Artifact[] {
    const rows = this.db.prepare('SELECT * FROM artifacts ORDER BY name ASC').all() as ArtifactRow[]
    return rows.map(row => this.rowToEntity(row))
  }

  getByProjectId(projectId: string): Artifact[] {
    const rows = this.db.prepare(
      'SELECT * FROM artifacts WHERE linked_project = ? ORDER BY name ASC',
    ).all(projectId) as ArtifactRow[]
    return rows.map(row => this.rowToEntity(row))
  }

  update(id: string, input: UpdateArtifactInput): Artifact | null {
    const existing = this.getById(id)
    if (!existing) return null

    this.db.prepare(`
      UPDATE artifacts
      SET type = ?, name = ?, source = ?, linked_project = ?, file_path = ?
      WHERE id = ?
    `).run(
      input.type ?? existing.mimeType,
      input.name ?? existing.filename,
      input.source ?? existing.url ?? null,
      input.linkedProject ?? existing.projectId ?? null,
      input.filePath ?? existing.localPath ?? null,
      id,
    )

    return this.getById(id)
  }

  delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM artifacts WHERE id = ?').run(id)
    return result.changes > 0
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) as count FROM artifacts').get() as { count: number }
    return row.count
  }

  private rowToEntity(row: ArtifactRow): Artifact {
    return {
      id: row.id,
      projectId: row.linked_project ?? '',
      filename: row.name,
      mimeType: row.type,
      size: 0,
      url: row.source ?? undefined,
      localPath: row.file_path ?? undefined,
      createdAt: '',
    }
  }
}
