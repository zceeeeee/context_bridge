import { Hono } from 'hono'
import { Platform } from '@context-bridge/core'
import { ConversationStore, MessageStore, initializeDatabase } from '@context-bridge/storage'
import { createLogger } from '@context-bridge/shared'

const conversationStore = new ConversationStore()
const messageStore = new MessageStore()
const logger = createLogger('conversations')

// Ensure DB tables exist
initializeDatabase()

const conversationRoutes = new Hono()

/**
 * GET /conversations
 * Query params:
 *   - limit (default: 20)
 *   - offset (default: 0)
 *   - platform (optional: chatgpt|claude|gemini|codex)
 *   - tag (optional)
 *
 * Returns: { data: Conversation[], total: number, limit: number, offset: number }
 */
conversationRoutes.get('/', (c) => {
  const limit = Math.min(Number(c.req.query('limit')) || 20, 100)
  const offset = Math.max(Number(c.req.query('offset')) || 0, 0)
  const platform = c.req.query('platform') as Platform | undefined
  const tag = c.req.query('tag')

  if (platform && !Object.values(Platform).includes(platform)) {
    return c.json({ error: `Invalid platform: ${platform}. Allowed: ${Object.values(Platform).join(', ')}` }, 400)
  }

  let allConversations

  if (platform && Object.values(Platform).includes(platform)) {
    allConversations = conversationStore.getByPlatform(platform)
  } else if (tag) {
    allConversations = conversationStore.getByTag(tag)
  } else {
    allConversations = conversationStore.getAll()
  }

  const total = allConversations.length
  const data = allConversations.slice(offset, offset + limit)

  return c.json({
    data,
    total,
    limit,
    offset,
  })
})

/**
 * POST /conversations/bulk
 * Accept structured conversation data from browser extension.
 * Body: { conversations: Array<{platform, title, url, messages: Array<{role, content}>}> }
 * Returns: { imported: number, skipped: number }
 */
conversationRoutes.post('/bulk', async (c) => {
  let body
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400)
  }

  const { conversations } = body
  if (!Array.isArray(conversations) || conversations.length === 0) {
    return c.json({ error: 'conversations must be a non-empty array' }, 400)
  }

  let imported = 0
  let skipped = 0

  for (const conv of conversations) {
    try {
      // Validate required fields
      if (!conv.platform || !conv.messages?.length) {
        skipped++
        continue
      }

      // Check for duplicate by URL (if provided)
      if (conv.url) {
        const existing = conversationStore.getAll().find(c => c.sourceUri === conv.url)
        if (existing) {
          // Update messages if conversation exists
          const existingMessages = messageStore.getByConversationId(existing.id)
          if (conv.messages.length > existingMessages.length) {
            // Has new messages, add them
            const newMessages = conv.messages.slice(existingMessages.length)
            messageStore.createBatch(
              newMessages.map((msg: { role: string; content: string }, i: number) => ({
                conversationId: existing.id,
                role: msg.role,
                content: msg.content,
                blocks: [],
                attachments: [],
              }))
            )
            conversationStore.update(existing.id, {
              summary: conv.title || existing.title,
            })
          }
          skipped++
          continue
        }
      }

      // Create new conversation
      const platform = conv.platform === 'auto' ? 'chatgpt' : conv.platform
      const savedConv = conversationStore.create({
        platform: platform,
        title: conv.title || 'Untitled',
        sourceUri: conv.url || null,
        tags: conv.tags || [],
      })

      // Create messages
      if (conv.messages.length > 0) {
        messageStore.createBatch(
          conv.messages.map((msg: { role: string; content: string }) => ({
            conversationId: savedConv.id,
            role: msg.role,
            content: msg.content,
            blocks: [],
            attachments: [],
          }))
        )
      }

      imported++
    } catch (err) {
      logger.error({ err, title: conv.title }, 'Failed to import conversation from extension')
      skipped++
    }
  }

  logger.info({ imported, skipped }, 'Bulk import from extension completed')
  return c.json({ imported, skipped })
})

/**
 * GET /conversations/:id
 * Query params:
 *   - includeMessages (default: false)
 *
 * Returns the conversation, optionally with messages.
 */
conversationRoutes.get('/:id', (c) => {
  const id = c.req.param('id')
  const includeMessages = c.req.query('includeMessages') === 'true'

  const conversation = conversationStore.getById(id)

  if (!conversation) {
    return c.json({ error: 'Conversation not found' }, 404)
  }

  if (includeMessages) {
    const messages = messageStore.getByConversationId(id)
    return c.json({
      ...conversation,
      messages,
    })
  }

  return c.json(conversation)
})

export { conversationRoutes }
