import { Hono } from 'hono'
import { writeFile, mkdir } from 'fs/promises'
import { join, extname } from 'path'
import { randomUUID } from 'crypto'
import { tmpdir } from 'os'
import { FileImporter, ParserRegistry } from '@context-bridge/parsers'
import { ImportStatus, Platform } from '@context-bridge/core'
import { ImportTaskStore, ConversationStore, MessageStore, initializeDatabase } from '@context-bridge/storage'
import { createLogger } from '@context-bridge/shared'

initializeDatabase()

const logger = createLogger('upload')
const uploadDir = join(tmpdir(), 'context-bridge-uploads')
const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50MB

const importer = new FileImporter(ParserRegistry.createDefault())
const taskStore = new ImportTaskStore()
const conversationStore = new ConversationStore()
const messageStore = new MessageStore()

const uploadRoutes = new Hono()

/**
 * POST /upload
 * Accepts multipart form data with a 'file' field.
 * Saves the file to a temp directory and starts import.
 * Returns: { taskId: string }
 */
uploadRoutes.post('/', async (c) => {
  try {
    const body = await c.req.parseBody()
    const file = body['file']

    if (!file || !(file instanceof File)) {
      return c.json({ error: 'Missing file field in form data' }, 400)
    }

    // Validate file extension
    const ext = extname(file.name).toLowerCase()
    const allowedExts = ['.json', '.jsonl', '.zip', '.html', '.htm']
    if (!allowedExts.includes(ext)) {
      return c.json({ error: `Unsupported file type: ${ext}. Allowed: ${allowedExts.join(', ')}` }, 400)
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return c.json({ error: `File too large: ${(file.size / 1024 / 1024).toFixed(1)}MB. Max: 50MB` }, 400)
    }

    // Save to temp directory
    await mkdir(uploadDir, { recursive: true })
    const tempFileName = `${randomUUID()}${ext}`
    const tempPath = join(uploadDir, tempFileName)
    const arrayBuffer = await file.arrayBuffer()
    await writeFile(tempPath, Buffer.from(arrayBuffer))

    // Create import task
    const platform = (body['platform'] as string) || 'auto'
    const task = taskStore.create({
      platform: (platform !== 'auto' ? platform : Platform.ChatGPT) as Platform,
      sourceType: 'upload',
      sourcePath: tempPath,
    })

    taskStore.markRunning(task.id)

    // Run import in background
    runUploadImport(task.id, tempPath).catch((err) => {
      logger.error({ err, taskId: task.id }, 'Import failed')
      taskStore.markFailed(task.id, err instanceof Error ? err.message : String(err))
    })

    return c.json({ taskId: task.id }, 202)
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Upload failed' }, 500)
  }
})

async function runUploadImport(taskId: string, filePath: string): Promise<void> {
  try {
    const result = await importer.importFile(filePath)

    for (const nr of result.results) {
      try {
        const conv = nr.conversation
        const savedConv = conversationStore.create({
          platform: conv.platform,
          title: conv.title ?? 'Untitled',
          summary: conv.summary,
          tags: conv.tags,
        })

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
        logger.error({ err, taskId }, 'Failed to persist conversation')
      }
    }

    if (result.status === ImportStatus.Completed) {
      taskStore.markCompleted(taskId)
    } else if (result.status === ImportStatus.Partial) {
      taskStore.update(taskId, {
        status: ImportStatus.Partial,
        completedAt: new Date().toISOString(),
      })
    } else {
      const errorMsg = result.errors.map((e) => e.message).join('; ')
      taskStore.markFailed(taskId, errorMsg || 'Import failed')
    }
  } catch (err) {
    taskStore.markFailed(taskId, err instanceof Error ? err.message : String(err))
  }
}

export { uploadRoutes }
