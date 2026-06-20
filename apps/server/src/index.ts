import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { serve } from '@hono/node-server'
import { APP_VERSION } from '@context-bridge/core'
import { createLogger } from '@context-bridge/shared'
import { importRoutes } from './routes/import.js'
import { conversationRoutes } from './routes/conversations.js'
import { reindexRoutes } from './routes/reindex.js'
import { extractRoutes } from './routes/extract.js'
import { searchRoutes } from './routes/search.js'
import { uploadRoutes } from './routes/upload.js'

const app = new Hono()
const log = createLogger('server')

// Middleware
app.use('*', cors())
app.use('*', logger())

// Health endpoint
app.get('/health', (c) => {
  return c.json({
    status: 'ok',
    version: APP_VERSION,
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
