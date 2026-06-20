import { Hono } from 'hono'
import { Platform } from '@context-bridge/core'
import { ConversationStore, MessageStore, initializeDatabase } from '@context-bridge/storage'

const conversationStore = new ConversationStore()
const messageStore = new MessageStore()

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
