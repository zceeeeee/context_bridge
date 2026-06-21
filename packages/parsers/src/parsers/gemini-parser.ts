import { Platform, generateId } from '@context-bridge/core'
import type { Parser, ParsedConversation, ParsedMessage } from './parser-interface.js'

/**
 * Google Takeout Gemini conversation format.
 *
 * Takeout exports Gemini data under `Takeout/Gemini/` as JSON files.
 * Each file can contain a single conversation or an array of conversations.
 *
 * Expected structure (single conversation):
 * {
 *   "title": "...",
 *   "conversation_id": "...",
 *   "create_time": "2024-01-01T00:00:00Z",
 *   "update_time": "2024-01-01T00:00:00Z",
 *   "messages": [
 *     {
 *       "role": "user" | "model",
 *       "content": "...",
 *       "create_time": "..."
 *     }
 *   ]
 * }
 *
 * Also handles the older Google Bard export format:
 * {
 *   "conversations": [
 *     {
 *       "conversation_id": "...",
 *       "prompt": "...",
 *       "response": "...",
 *       "create_time": "..."
 *     }
 *   ]
 * }
 */

interface GeminiMessage {
  role?: string
  author?: string
  content?: string
  text?: string
  message?: string
  create_time?: string
  timestamp?: string
  parts?: Array<{ text?: string } | string>
}

interface GeminiConversation {
  title?: string
  conversation_id?: string
  id?: string
  create_time?: string
  created_at?: string
  update_time?: string
  updated_at?: string
  messages?: GeminiMessage[]
  turns?: GeminiMessage[]
  // Bard legacy format
  prompt?: string
  response?: string
}

/** Parser for Google Gemini (Takeout) conversation export format. */
export class GeminiParser implements Parser {
  readonly platform = Platform.Gemini

  canParse(data: string | object): boolean {
    try {
      const parsed = typeof data === 'string' ? JSON.parse(data) : data
      const conversations = this.extractConversations(parsed)
      if (conversations.length === 0) return false
      return this.isGeminiConversation(conversations[0])
    } catch {
      return false
    }
  }

  parse(data: string | object): ParsedConversation[] {
    const parsed = typeof data === 'string' ? JSON.parse(data) : data
    const conversations = this.extractConversations(parsed)

    return conversations
      .filter((c) => this.isGeminiConversation(c))
      .map((c) => this.parseConversation(c))
  }

  private extractConversations(parsed: unknown): GeminiConversation[] {
    if (Array.isArray(parsed)) {
      return parsed as GeminiConversation[]
    }
    if (typeof parsed === 'object' && parsed !== null) {
      const obj = parsed as Record<string, unknown>
      // Google Takeout wrapper: { conversations: [...] }
      if (Array.isArray(obj.conversations)) {
        return obj.conversations as GeminiConversation[]
      }
      // Direct object with messages/turns
      if (Array.isArray(obj.messages) || Array.isArray(obj.turns)) {
        return [obj as GeminiConversation]
      }
      // Single conversation with prompt/response (Bard legacy)
      if (typeof obj.prompt === 'string' && typeof obj.response === 'string') {
        return [obj as GeminiConversation]
      }
    }
    return []
  }

  private isGeminiConversation(obj: unknown): obj is GeminiConversation {
    if (typeof obj !== 'object' || obj === null) return false
    const conv = obj as Record<string, unknown>

    // Modern format: has messages or turns array
    if (Array.isArray(conv.messages) || Array.isArray(conv.turns)) {
      return true
    }

    // Bard legacy format: has prompt and response
    if (typeof conv.prompt === 'string' && typeof conv.response === 'string') {
      return true
    }

    // Check for Google-specific fields
    if (conv.conversation_id && (conv.title || conv.prompt)) {
      return true
    }

    return false
  }

  private parseConversation(conv: GeminiConversation): ParsedConversation {
    const id = conv.conversation_id ?? conv.id ?? generateId()
    const messages = this.extractMessages(conv)

    return {
      id,
      platform: Platform.Gemini,
      title: conv.title ?? 'Untitled Gemini Conversation',
      messages,
      createdAt: this.parseTimestamp(conv.create_time ?? conv.created_at),
      updatedAt: this.parseTimestamp(conv.update_time ?? conv.updated_at),
      metadata: {
        source: 'google_takeout',
      },
    }
  }

  private extractMessages(conv: GeminiConversation): ParsedMessage[] {
    // Modern format with messages array
    if (Array.isArray(conv.messages) && conv.messages.length > 0) {
      return conv.messages.map((msg) => this.parseMessage(msg))
    }

    // Turns format
    if (Array.isArray(conv.turns) && conv.turns.length > 0) {
      return conv.turns.map((msg) => this.parseMessage(msg))
    }

    // Bard legacy: prompt + response
    if (conv.prompt && conv.response) {
      return [
        this.createMessage('user', conv.prompt, conv.create_time),
        this.createMessage('model', conv.response, conv.create_time),
      ]
    }

    return []
  }

  private parseMessage(msg: GeminiMessage): ParsedMessage {
    const role = this.normalizeRole(msg.role ?? msg.author ?? 'user')
    const content = this.extractContent(msg)
    const timestamp = this.parseTimestamp(msg.create_time ?? msg.timestamp)

    return {
      id: generateId(),
      role,
      content,
      createdAt: timestamp,
    }
  }

  private createMessage(
    role: string,
    content: string,
    timestamp?: string,
  ): ParsedMessage {
    return {
      id: generateId(),
      role: this.normalizeRole(role),
      content,
      createdAt: this.parseTimestamp(timestamp),
    }
  }

  private extractContent(msg: GeminiMessage): string {
    // Direct content fields
    if (msg.content) return msg.content
    if (msg.text) return msg.text
    if (msg.message) return msg.message

    // Parts array (multimodal format)
    if (Array.isArray(msg.parts) && msg.parts.length > 0) {
      return msg.parts
        .map((part) => {
          if (typeof part === 'string') return part
          if (part.text) return part.text
          return ''
        })
        .filter(Boolean)
        .join('\n')
    }

    return ''
  }

  private normalizeRole(role: string): 'user' | 'assistant' | 'system' {
    const lower = role.toLowerCase()
    if (lower === 'user' || lower === 'human') return 'user'
    if (lower === 'model' || lower === 'assistant' || lower === 'ai' || lower === 'bard') {
      return 'assistant'
    }
    if (lower === 'system') return 'system'
    return 'user'
  }

  private parseTimestamp(value: unknown): string | undefined {
    if (!value) return undefined
    if (typeof value === 'string') {
      const date = new Date(value)
      if (!isNaN(date.getTime())) return date.toISOString()
    }
    if (typeof value === 'number') {
      const ms = value < 1e12 ? value * 1000 : value
      return new Date(ms).toISOString()
    }
    return undefined
  }
}
