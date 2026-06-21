import { Hono } from 'hono'
import { FileImporter, ParserRegistry, type SourceUriIndex } from '@context-bridge/parsers'
import { ImportStatus, Platform, safeResolve, PathTraversalError } from '@context-bridge/core'
import type { ImportTask } from '@context-bridge/core'
import { ImportTaskStore, ConversationStore, MessageStore, initializeDatabase } from '@context-bridge/storage'

// In-memory task tracking (persists across requests within the same process)
const runningTasks = new Map<string, ImportTask>()

const parserRegistry = ParserRegistry.createDefault()
const taskStore = new ImportTaskStore()
const conversationStore = new ConversationStore()
const messageStore = new MessageStore()

// Ensure DB tables exist
initializeDatabase()

const importRoutes = new Hono()

/**
 * POST /import
 * Body: { filePath: string, platform?: string, force?: boolean }
 * Returns: { taskId: string }
 *
 * Kicks off an async import and returns immediately with the task ID.
 * Poll GET /import/:id to check progress.
 *
 * When force is false (default), existing conversations are used for deduplication.
 * When force is true, dedup is skipped and all conversations are imported.
 */
importRoutes.post('/', async (c) => {
  let body: { filePath?: string; platform?: string; force?: boolean }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400)
  }

  const { filePath, platform, force } = body

  if (!filePath || typeof filePath !== 'string') {
    return c.json({ error: 'filePath is required and must be a string' }, 400)
  }

  // Validate file extension
  const ext = filePath.toLowerCase().split('.').pop()
  const allowedExts = ['json', 'jsonl', 'zip', 'html', 'htm']
  if (!ext || !allowedExts.includes(ext)) {
    return c.json({ error: `Unsupported file type: .${ext}. Allowed: ${allowedExts.join(', ')}` }, 400)
  }

  // Resolve safe base directory for imports
  const importBaseDir = process.env.CONTEXT_BRIDGE_DATA_DIR || './data'

  // Validate path against traversal attacks
  let safePath: string
  try {
    safePath = safeResolve(importBaseDir, filePath)
  } catch (err) {
    if (err instanceof PathTraversalError) {
      console.warn(`[security] Path traversal attempt blocked: ${filePath}`)
      return c.json({ error: 'Invalid file path: path escapes allowed directory' }, 400)
    }
    return c.json({ error: 'Invalid file path' }, 400)
  }

  // Create a task record in the DB
  const task = taskStore.create({
    platform: (platform as Platform) ?? Platform.ChatGPT,
    sourceType: 'file',
    sourcePath: safePath,
  })

  // Mark running
  taskStore.markRunning(task.id)
  const runningTask = taskStore.getById(task.id)!
  runningTasks.set(task.id, runningTask)

  // Safety timeout: clean up if task hangs for more than 5 minutes
  setTimeout(() => {
    if (runningTasks.has(task.id)) {
      runningTasks.delete(task.id)
      taskStore.markFailed(task.id, 'Import timed out after 5 minutes')
    }
  }, 300_000)

  // Build sourceUriIndex for incremental dedup (unless force=true)
  const sourceUriIndex: SourceUriIndex = new Map()
  if (force !== true) {
    // Populate from existing conversations for dedup
    const existingConversations = conversationStore.getAll()
    for (const conv of existingConversations) {
      if (conv.sourceUri) {
        sourceUriIndex.set(conv.sourceUri, conv.id)
      }
    }
  }

  // Create a per-request FileImporter with the configured sourceUriIndex
  const importer = new FileImporter(parserRegistry, { sourceUriIndex })

  // Fire-and-forget: run import in background
  runImport(task.id, safePath, importer).catch((err) => {
    console.error(`[import] Background import failed for task ${task.id}:`, err)
    taskStore.markFailed(task.id, err instanceof Error ? err.message : String(err))
    runningTasks.delete(task.id)
  })

  return c.json({ taskId: task.id }, 202)
})

/**
 * GET /import/:id
 * Returns the ImportTask status.
 */
importRoutes.get('/:id', (c) => {
  const id = c.req.param('id')
  const task = taskStore.getById(id)

  if (!task) {
    return c.json({ error: 'Import task not found' }, 404)
  }

  return c.json(task)
})

/**
 * Background import runner.
 * Parses the file, persists conversations and messages, then marks the task complete.
 */
async function runImport(taskId: string, filePath: string, importer: FileImporter): Promise<void> {
  try {
    const result = await importer.importFile(filePath)

    // Persist each normalized conversation + messages
    for (const nr of result.results) {
      try {
        // Create conversation in DB - use the returned ID (not the parsed one)
        const conv = nr.conversation
        const savedConv = conversationStore.create({
          platform: conv.platform,
          title: conv.title ?? 'Untitled',
          summary: conv.summary,
          tags: conv.tags,
        })

        // Create messages using the DB-generated conversation ID
        if (nr.messages.length > 0) {
          messageStore.createBatch(
            nr.messages.map((msg) => ({
              conversationId: savedConv.id,
              role: msg.role,
              content: msg.content,
              blocks: msg.blocks,
              attachments: msg.attachments,
            })),
          )
        }
      } catch (err) {
        console.error(`[import] Failed to persist conversation in task ${taskId}:`, err)
        // Continue with other conversations
      }
    }

    // Mark task completed or partial
    if (result.status === ImportStatus.Completed) {
      taskStore.markCompleted(taskId)
    } else if (result.status === ImportStatus.Partial) {
      taskStore.update(taskId, {
        status: ImportStatus.Partial,
        completedAt: new Date().toISOString(),
      })
    } else {
      const errorMsg = result.errors.map((e) => e.message).join('; ')
      taskStore.markFailed(taskId, errorMsg || 'Import failed with no specific error')
    }
  } catch (err) {
    taskStore.markFailed(taskId, err instanceof Error ? err.message : String(err))
  } finally {
    runningTasks.delete(taskId)
  }
}

export { importRoutes }
