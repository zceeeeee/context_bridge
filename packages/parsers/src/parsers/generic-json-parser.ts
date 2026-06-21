import { Platform, generateId } from '@context-bridge/core'
import type { Parser, ParsedConversation, ParsedMessage } from './parser-interface.js'

/**
 * Generic JSON fallback parser.
 *
 * Auto-detects common conversation JSON structures that don't match
 * any specific platform parser. Handles:
 *
 * 1. Array of messages with role/content fields
 * 2. Object with messages array
 * 3. Chat-like structures with sender/recipient patterns
 * 4. Threaded conversations with parent-child relationships
 * 5. Any JSON with arrays of objects containing text-like fields
 *
 * This parser has the lowest priority in auto-detection - it runs last
 * after all platform-specific parsers have been tried.
 */

interface GenericMessage {
  role?: string
  sender?: string
  author?: string
  from?: string
  type?: string
  content?: string
  text?: string
  message?: string
  body?: string
  value?: string
  timestamp?: string
  created_at?: string
  time?: string
  date?: string
}

interface GenericConversation {
  title?: string
  name?: string
  subject?: string
  id?: string
  conversation_id?: string
  messages?: unknown[]
  turns?: unknown[]
  entries?: unknown[]
  data?: unknown[]
}

/** Fallback parser for generic JSON conversation structures. */
export class GenericJSONParser implements Parser {
  readonly platform = Platform.ChatGPT // Default platform for generic imports

  canParse(data: string | object): boolean {
    try {
      const parsed = typeof data === 'string' ? JSON.parse(data) : data
      return this.detectStructure(parsed) !== null
    } catch {
      return false
    }
  }

  parse(data: string | object): ParsedConversation[] {
    const parsed = typeof data === 'string' ? JSON.parse(data) : data
    const structure = this.detectStructure(parsed)

    if (!structure) {
      throw new Error('Unable to detect conversation structure in JSON data')
    }

    return this.extractConversations(parsed, structure)
  }

  // ==================== Structure Detection ====================

  private detectStructure(
    data: unknown,
  ): 'array-of-messages' | 'conversation-with-messages' | 'array-of-conversations' | 'nested-messages' | null {
    // Array of conversations
    if (Array.isArray(data) && data.length > 0) {
      const first = data[0]
      if (this.looksLikeConversation(first)) {
        return 'array-of-conversations'
      }
      if (this.looksLikeMessage(first)) {
        return 'array-of-messages'
      }
    }

    // Single object
    if (typeof data === 'object' && data !== null) {
      const obj = data as Record<string, unknown>

      // Object with a messages-like array
      const messageArrays = ['messages', 'turns', 'entries', 'data', 'items', 'history']
      for (const key of messageArrays) {
        if (Array.isArray(obj[key]) && obj[key].length > 0) {
          const first = (obj[key] as unknown[])[0]
          if (this.looksLikeMessage(first)) {
            return 'conversation-with-messages'
          }
          if (this.looksLikeConversation(first)) {
            return 'nested-messages'
          }
        }
      }
    }

    return null
  }

  private looksLikeMessage(obj: unknown): boolean {
    if (typeof obj !== 'object' || obj === null) return false
    const msg = obj as Record<string, unknown>

    // Has a role/sender field AND a content/text field
    const hasRole = typeof msg.role === 'string' || typeof msg.sender === 'string' ||
      typeof msg.author === 'string' || typeof msg.from === 'string' ||
      typeof msg.type === 'string'
    const hasContent = typeof msg.content === 'string' || typeof msg.text === 'string' ||
      typeof msg.message === 'string' || typeof msg.body === 'string' ||
      typeof msg.value === 'string'

    return hasRole && hasContent
  }

  private looksLikeConversation(obj: unknown): boolean {
    if (typeof obj !== 'object' || obj === null) return false
    const conv = obj as Record<string, unknown>

    // Has a messages-like array inside
    const messageArrays = ['messages', 'turns', 'entries', 'data']
    for (const key of messageArrays) {
      if (Array.isArray(conv[key]) && conv[key].length > 0) {
        return this.looksLikeMessage((conv[key] as unknown[])[0])
      }
    }

    return false
  }

  // ==================== Extraction ====================

  private extractConversations(
    data: unknown,
    structure: string,
  ): ParsedConversation[] {
    switch (structure) {
      case 'array-of-messages':
        return [this.wrapMessagesAsConversation(data as GenericMessage[])]

      case 'conversation-with-messages':
        return [this.parseConversationObject(data as GenericConversation)]

      case 'array-of-conversations':
        return (data as GenericConversation[]).map((c) =>
          this.parseConversationObject(c),
        )

      case 'nested-messages': {
        const obj = data as Record<string, unknown>
        const key = this.findMessageArrayKey(obj)
        if (key && Array.isArray(obj[key])) {
          const items = obj[key] as unknown[]
          if (items.length > 0 && this.looksLikeConversation(items[0])) {
            return items.map((c) => this.parseConversationObject(c as GenericConversation))
          }
        }
        return []
      }

      default:
        return []
    }
  }

  private findMessageArrayKey(obj: Record<string, unknown>): string | null {
    const candidates = ['conversations', 'chats', 'sessions', 'threads', 'items', 'data']
    for (const key of candidates) {
      if (Array.isArray(obj[key]) && obj[key].length > 0) {
        return key
      }
    }
    return null
  }

  private parseConversationObject(conv: GenericConversation): ParsedConversation {
    const messageArrays = ['messages', 'turns', 'entries', 'data']
    let rawMessages: GenericMessage[] = []

    for (const key of messageArrays) {
      const arr = (conv as Record<string, unknown>)[key]
      if (Array.isArray(arr) && arr.length > 0 && this.looksLikeMessage(arr[0])) {
        rawMessages = arr as GenericMessage[]
        break
      }
    }

    const messages = rawMessages
      .map((msg) => this.parseMessage(msg))
      .filter((m): m is ParsedMessage => m !== null)

    const id = conv.id ?? conv.conversation_id ?? generateId()
    const title = conv.title ?? conv.name ?? conv.subject ?? this.inferTitle(messages)

    return {
      id: typeof id === 'string' ? id : generateId(),
      platform: this.platform,
      title,
      messages,
      createdAt: this.extractTimestamp(rawMessages[0]),
      updatedAt: this.extractTimestamp(rawMessages[rawMessages.length - 1]),
      metadata: {
        source: 'generic_json',
        originalKeys: Object.keys(conv as object),
      },
    }
  }

  private wrapMessagesAsConversation(messages: GenericMessage[]): ParsedConversation {
    const parsed = messages
      .map((msg) => this.parseMessage(msg))
      .filter((m): m is ParsedMessage => m !== null)

    return {
      id: generateId(),
      platform: this.platform,
      title: this.inferTitle(parsed),
      messages: parsed,
      createdAt: this.extractTimestamp(messages[0]),
      updatedAt: this.extractTimestamp(messages[messages.length - 1]),
      metadata: {
        source: 'generic_json',
      },
    }
  }

  private parseMessage(msg: GenericMessage): ParsedMessage | null {
    const role = this.normalizeRole(
      msg.role ?? msg.sender ?? msg.author ?? msg.from ?? msg.type ?? 'user',
    )
    const content = (
      msg.content ?? msg.text ?? msg.message ?? msg.body ?? msg.value ?? ''
    ).trim()

    if (!content) return null

    return {
      id: generateId(),
      role,
      content,
      createdAt: this.extractTimestamp(msg),
    }
  }

  private normalizeRole(role: string): 'user' | 'assistant' | 'system' {
    const lower = role.toLowerCase().replace(/[_\s]/g, '')

    if (['user', 'human', 'me', 'prompt'].includes(lower)) return 'user'
    if (['assistant', 'ai', 'bot', 'model', 'response', 'reply', 'gpt', 'agent'].includes(lower)) {
      return 'assistant'
    }
    if (['system', 'sys', 'context'].includes(lower)) return 'system'

    return 'user'
  }

  private extractTimestamp(obj: unknown): string | undefined {
    if (typeof obj !== 'object' || obj === null) return undefined
    const msg = obj as Record<string, unknown>

    const tsFields = ['timestamp', 'created_at', 'create_time', 'time', 'date', 'createdAt']
    for (const field of tsFields) {
      const val = msg[field]
      if (val) {
        if (typeof val === 'string') {
          const d = new Date(val)
          if (!isNaN(d.getTime())) return d.toISOString()
        }
        if (typeof val === 'number') {
          const ms = val < 1e12 ? val * 1000 : val
          return new Date(ms).toISOString()
        }
      }
    }

    return undefined
  }

  private inferTitle(messages: ParsedMessage[]): string {
    const firstUser = messages.find((m) => m.role === 'user')
    if (firstUser) {
      const title = firstUser.content.slice(0, 60)
      return title.length < firstUser.content.length ? title + '...' : title
    }
    return 'Imported Conversation'
  }
}
