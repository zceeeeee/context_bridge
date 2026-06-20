import { Hono } from 'hono'
import { initializeDatabase } from '@context-bridge/storage'
import { reindex } from '@context-bridge/search'

// Ensure DB tables exist
initializeDatabase()

const reindexRoutes = new Hono()

/**
 * POST /reindex
 * Rebuilds the FTS search index from existing conversations and messages.
 */
reindexRoutes.post('/', (c) => {
  try {
    const result = reindex()

    return c.json({
      status: 'ok',
      conversations: result.conversations,
      messages: result.messages,
      memories: result.memories,
      timestamp: new Date().toISOString(),
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return c.json({ error: `Reindex failed: ${message}` }, 500)
  }
})

export { reindexRoutes }
