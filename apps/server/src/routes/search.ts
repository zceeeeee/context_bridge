import { Hono } from 'hono'
import {
  ConversationStore,
  MemoryStore,
  ProjectStore,
  initializeDatabase,
} from '@context-bridge/storage'
import {
  searchConversations,
  searchMessages,
  searchMemories,
  ContextPackBuilder,
} from '@context-bridge/search'
import type { Platform, MemoryType, ProjectStatus } from '@context-bridge/core'

initializeDatabase()

const conversationStore = new ConversationStore()
const memoryStore = new MemoryStore()
const projectStore = new ProjectStore()
const contextPackBuilder = new ContextPackBuilder()

const searchRoutes = new Hono()

/**
 * GET /search
 * Unified search across conversations, messages, and memories.
 *
 * Query params:
 *   - q (required): search query
 *   - platform (optional): chatgpt|claude|gemini|codex
 *   - type (optional): conversations|messages|memories|all (default: all)
 *   - limit (optional): max results per category (default: 10)
 */
searchRoutes.get('/', (c) => {
  const query = c.req.query('q')
  if (!query || !query.trim()) {
    return c.json({ error: 'Query parameter "q" is required' }, 400)
  }

  const platform = c.req.query('platform') as Platform | undefined
  const type = c.req.query('type') ?? 'all'
  const limit = Math.min(Number(c.req.query('limit')) || 10, 50)

  const searchOpts = { query, limit, platform }

  const result: Record<string, unknown> = {
    query,
    type,
  }

  if (type === 'all' || type === 'conversations') {
    result.conversations = searchConversations(searchOpts).map((r) => ({
      id: r.item.id,
      title: r.item.title,
      platform: r.item.platform,
      summary: r.item.summary,
      tags: r.item.tags,
      rank: r.rank,
      snippet: r.snippet,
    }))
  }

  if (type === 'all' || type === 'messages') {
    result.messages = searchMessages(searchOpts).map((r) => ({
      id: r.item.id,
      conversationId: r.item.conversationId,
      role: r.item.role,
      content: r.item.content.slice(0, 200),
      rank: r.rank,
      snippet: r.snippet,
    }))
  }

  if (type === 'all' || type === 'memories') {
    result.memories = searchMemories(searchOpts).map((r) => ({
      id: r.item.id,
      type: r.item.type,
      content: r.item.content,
      confidence: r.item.confidence,
      rank: r.rank,
      snippet: r.snippet,
    }))
  }

  return c.json(result)
})

/**
 * GET /search/conversations
 * Search only conversations.
 *
 * Query params:
 *   - q (required)
 *   - platform (optional)
 *   - limit (optional, default 20)
 *   - offset (optional, default 0)
 */
searchRoutes.get('/conversations', (c) => {
  const query = c.req.query('q')
  if (!query || !query.trim()) {
    return c.json({ error: 'Query parameter "q" is required' }, 400)
  }

  const platform = c.req.query('platform') as Platform | undefined
  const limit = Math.min(Number(c.req.query('limit')) || 20, 50)
  const offset = Math.max(Number(c.req.query('offset')) || 0, 0)

  const results = searchConversations({ query, limit, offset, platform })

  return c.json({
    query,
    total: results.length,
    data: results.map((r) => ({
      ...r.item,
      rank: r.rank,
      snippet: r.snippet,
    })),
  })
})

/**
 * GET /search/memory
 * Search only memories.
 *
 * Query params:
 *   - q (required)
 *   - type (optional): preference|skill|workflow|constraint|decision|project|fact
 *   - minConfidence (optional): 0-1
 *   - limit (optional, default 20)
 *   - offset (optional, default 0)
 */
searchRoutes.get('/memory', (c) => {
  const query = c.req.query('q')
  if (!query || !query.trim()) {
    return c.json({ error: 'Query parameter "q" is required' }, 400)
  }

  const type = c.req.query('type') as MemoryType | undefined
  const minConfidenceRaw = Number(c.req.query('minConfidence'))
  const minConfidence = isNaN(minConfidenceRaw) ? 0 : Math.max(0, Math.min(1, minConfidenceRaw))
  const limit = Math.min(Number(c.req.query('limit')) || 20, 50)
  const offset = Math.max(Number(c.req.query('offset')) || 0, 0)

  let results = searchMemories({ query, limit: limit + offset, type })

  if (minConfidence > 0) {
    results = results.filter((r) => r.item.confidence >= minConfidence)
  }

  // Apply offset manually since FTS doesn't support offset with confidence filter
  results = results.slice(offset, offset + limit)

  return c.json({
    query,
    total: results.length,
    data: results.map((r) => ({
      ...r.item,
      rank: r.rank,
      snippet: r.snippet,
    })),
  })
})

/**
 * GET /search/projects
 * List projects (not FTS, but included for API completeness).
 *
 * Query params:
 *   - q (optional): filter by name substring
 *   - status (optional): active|archived
 *   - limit (optional, default 20)
 */
searchRoutes.get('/projects', (c) => {
  const query = c.req.query('q')
  const status = c.req.query('status')
  const limit = Math.min(Number(c.req.query('limit')) || 20, 100)

  let projects = status
    ? projectStore.getByStatus(status as ProjectStatus)
    : projectStore.getAll()

  if (query && query.trim()) {
    const lowerQuery = query.toLowerCase()
    projects = projects.filter(
      (p) =>
        p.name.toLowerCase().includes(lowerQuery) ||
        p.description?.toLowerCase().includes(lowerQuery),
    )
  }

  projects = projects.slice(0, limit)

  return c.json({
    query,
    total: projects.length,
    data: projects.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      status: p.status,
      conversationCount: p.conversationIds.length,
      artifactCount: p.artifactIds.length,
      tags: p.tags,
    })),
  })
})

export { searchRoutes }
