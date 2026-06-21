import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { serve } from '@hono/node-server'
import { APP_VERSION } from '@context-bridge/core'
import { createLogger } from '@context-bridge/shared'
import { ConversationStore, MemoryStore, ProjectStore } from '@context-bridge/storage'
import { importRoutes } from './routes/import.js'
import { conversationRoutes } from './routes/conversations.js'
import { reindexRoutes } from './routes/reindex.js'
import { extractRoutes } from './routes/extract.js'
import { searchRoutes } from './routes/search.js'
import { uploadRoutes } from './routes/upload.js'

const app = new Hono()
const log = createLogger('server')

// Request ID middleware — generates a unique ID and exposes it via header
app.use('*', async (c, next) => {
  const requestId = c.req.header('x-request-id') ?? randomUUID()
  c.header('X-Request-Id', requestId)
  // Store in a variable on the response for error handler access
  ;(c as any)._requestId = requestId
  await next()
})

// Global error handler
app.onError((err, c) => {
  const requestId = (c as any)._requestId as string | undefined
  log.error({ err, requestId }, 'Unhandled error')
  return c.json(
    { error: 'Internal server error', message: err.message, requestId },
    500,
  )
})

// Middleware
app.use('*', cors({
  origin: ['http://localhost:3000', 'http://localhost:5173', 'http://localhost:4173'],
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400,
}))
app.use('*', logger())

// Body size limit middleware for upload route (50MB)
app.use('/upload/*', async (c, next) => {
  const contentLength = c.req.header('content-length')
  if (contentLength && Number(contentLength) > 50 * 1024 * 1024) {
    return c.json({ error: 'Request body too large. Max size: 50MB' }, 413)
  }
  await next()
})

// 404 handler for unmatched routes
app.notFound((c) => {
  const requestId = (c as any)._requestId as string | undefined
  return c.json({ error: 'Not found', path: c.req.path, requestId }, 404)
})

// Health endpoint
app.get('/health', (c) => {
  return c.json({
    status: 'ok',
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
  })
})

// Stats endpoint — returns aggregate counts across all stores
app.get('/stats', (c) => {
  const conversations = new ConversationStore()
  const memories = new MemoryStore()
  const projects = new ProjectStore()

  return c.json({
    conversations: conversations.count(),
    memories: memories.count(),
    projects: projects.count(),
    timestamp: new Date().toISOString(),
  })
})

// Mount routes
app.route('/import', importRoutes)
app.route('/conversations', conversationRoutes)
app.route('/reindex', reindexRoutes)
app.route('/extract', extractRoutes)
app.route('/search', searchRoutes)
app.route('/upload', uploadRoutes)

// Start server
const port = Number(process.env.PORT) || 3000

serve({ fetch: app.fetch, port }, () => {
  log.info(`Context Bridge server running on http://localhost:${port}`)
  log.info(`Health: http://localhost:${port}/health`)
})
