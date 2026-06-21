import { Hono } from 'hono'
import { ExtractionPipeline, createLLMClient } from '@context-bridge/extractor'
import type { ExtractionResult, BatchResult } from '@context-bridge/extractor'
import { MemoryStore, initializeDatabase } from '@context-bridge/storage'
import type { MemoryType } from '@context-bridge/core'

initializeDatabase()

const memoryStore = new MemoryStore()

// Lazy-initialized pipeline (created on first use to avoid errors if env vars are missing)
let pipeline: ExtractionPipeline | null = null

function getPipeline(): ExtractionPipeline {
  if (!pipeline) {
    const llm = createLLMClient()
    pipeline = new ExtractionPipeline(llm)
  }
  return pipeline
}

// In-memory task tracking for batch operations
const batchTasks = new Map<string, {
  status: 'running' | 'completed' | 'failed' | 'partial'
  result?: BatchResult
  error?: string
  startedAt: string
  completedAt?: string
}>()

const extractRoutes = new Hono()

/**
 * POST /extract/:conversationId
 * Trigger extraction for a single conversation.
 * Returns the extraction result synchronously.
 */
extractRoutes.post('/:conversationId', async (c) => {
  const conversationId = c.req.param('conversationId')

  if (!conversationId || typeof conversationId !== 'string' || conversationId.trim().length === 0) {
    return c.json({ error: 'conversationId is required' }, 400)
  }

  try {
    const pipelineInstance = getPipeline()
    const result = await pipelineInstance.processConversation(conversationId)
    return c.json(result, result.errors.length > 0 ? 207 : 200)
  } catch (err) {
    return c.json(
      {
        error: 'Extraction failed',
        message: err instanceof Error ? err.message : String(err),
      },
      500,
    )
  }
})

/**
 * POST /extract/batch
 * Body: { conversationIds: string[] }
 * Trigger extraction for multiple conversations.
 * Returns a task ID for polling.
 */
extractRoutes.post('/batch', async (c) => {
  let body: { conversationIds?: string[] }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400)
  }

  const { conversationIds } = body

  if (!Array.isArray(conversationIds) || conversationIds.length === 0) {
    return c.json({ error: 'conversationIds must be a non-empty array' }, 400)
  }

  if (conversationIds.length > 100) {
    return c.json({ error: 'Too many conversationIds. Max: 100' }, 400)
  }

  if (!conversationIds.every((id) => typeof id === 'string' && id.trim().length > 0)) {
    return c.json({ error: 'All conversationIds must be non-empty strings' }, 400)
  }

  const taskId = `batch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  batchTasks.set(taskId, {
    status: 'running',
    startedAt: new Date().toISOString(),
  })

  // Fire-and-forget batch processing
  const pipelineInstance = getPipeline()
  pipelineInstance.processBatch(conversationIds).then((result) => {
    const task = batchTasks.get(taskId)
    if (task) {
      task.status = result.failed > 0 ? (result.successful > 0 ? 'partial' : 'failed') : 'completed'
      task.result = result
      task.completedAt = new Date().toISOString()
      // Auto-cleanup completed tasks after 1 hour
      setTimeout(() => batchTasks.delete(taskId), 3600_000)
    }
  }).catch((err) => {
    const task = batchTasks.get(taskId)
    if (task) {
      task.status = 'failed'
      task.error = err instanceof Error ? err.message : String(err)
      task.completedAt = new Date().toISOString()
      // Auto-cleanup failed tasks after 1 hour
      setTimeout(() => batchTasks.delete(taskId), 3600_000)
    }
  })

  return c.json({ taskId }, 202)
})

/**
 * GET /extract/status/:taskId
 * Poll batch extraction status.
 */
extractRoutes.get('/status/:taskId', (c) => {
  const taskId = c.req.param('taskId')
  const task = batchTasks.get(taskId)

  if (!task) {
    return c.json({ error: 'Task not found' }, 404)
  }

  return c.json({
    taskId,
    status: task.status,
    result: task.result,
    error: task.error,
    startedAt: task.startedAt,
    completedAt: task.completedAt,
  })
})

/**
 * GET /memory
 * Query params:
 *   - type (optional: preference|skill|workflow|constraint|decision|project)
 *   - minConfidence (optional: 0-1)
 *
 * Returns filtered memories.
 */
extractRoutes.get('/memory', (c) => {
  const type = c.req.query('type') as MemoryType | undefined
  const minConfidence = c.req.query('minConfidence')

  let memories = memoryStore.getAll()

  if (type) {
    memories = memories.filter((m) => m.type === type)
  }

  if (minConfidence) {
    const threshold = parseFloat(minConfidence)
    if (!isNaN(threshold)) {
      memories = memories.filter((m) => m.confidence >= threshold)
    }
  }

  return c.json({
    data: memories,
    total: memories.length,
  })
})

/**
 * GET /memory/:id
 * Returns a single memory by ID.
 */
extractRoutes.get('/memory/:id', (c) => {
  const id = c.req.param('id')
  const memory = memoryStore.getById(id)

  if (!memory) {
    return c.json({ error: 'Memory not found' }, 404)
  }

  return c.json(memory)
})

export { extractRoutes }
