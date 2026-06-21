import { Platform, generateId } from '@context-bridge/core'
import type { Parser, ParsedConversation, ParsedMessage } from './parser-interface.js'

interface ClaudeMessage {
  uuid: string
  text: string
  sender: 'human' | 'assistant'
  created_at: string
  updated_at: string
  content?: Array<{ type: string; text?: string }>
  attachments?: unknown[]
  files?: unknown[]
}

interface ClaudeConversation {
  uuid: string
  name: string
  created_at: string
  updated_at: string
  chat_messages: ClaudeMessage[]
  account?: { uuid: string }
}

/** Parser for Claude conversation export format. */
export class ClaudeParser implements Parser {
  readonly platform = Platform.Claude

  canParse(data: string | object): boolean {
    try {
      const parsed = typeof data === 'string' ? JSON.parse(data) : data
      // Claude export can be an array or an object with a conversations array
      const conversations = this.extractConversations(parsed)
      if (conversations.length === 0) return false
      return this.isClaudeConversation(conversations[0])
    } catch {
      return false
    }
  }

  parse(data: string | object): ParsedConversation[] {
    const parsed = typeof data === 'string' ? JSON.parse(data) : data
    const conversations = this.extractConversations(parsed)

    return conversations
      .filter((c) => this.isClaudeConversation(c))
      .map((c) => this.parseConversation(c))
  }

  private extractConversations(parsed: unknown): ClaudeConversation[] {
    if (Array.isArray(parsed)) {
      return parsed as ClaudeConversation[]
    }
    if (typeof parsed === 'object' && parsed !== null) {
      const obj = parsed as Record<string, unknown>
      // Could be { conversations: [...] } or { chats: [...] }
      if (Array.isArray(obj.conversations)) return obj.conversations as ClaudeConversation[]
      if (Array.isArray(obj.chats)) return obj.chats as ClaudeConversation[]
      // Single conversation object
      if (obj.uuid && obj.chat_messages) return [obj as unknown as ClaudeConversation]
    }
    return []
  }

  private isClaudeConversation(obj: unknown): obj is ClaudeConversation {
    if (typeof obj !== 'object' || obj === null) return false
    const conv = obj as Record<string, unknown>
    return (
      typeof conv.uuid === 'string' &&
      Array.isArray(conv.chat_messages)
    )
  }

  private parseConversation(conv: ClaudeConversation): ParsedConversation {
    const messages = conv.chat_messages.map((msg) => this.parseMessage(msg))

    return {
      id: conv.uuid,
      platform: Platform.Claude,
      title: conv.name ?? 'Untitled Conversation',
      messages,
      createdAt: this.safeISO(conv.created_at),
      updatedAt: this.safeISO(conv.updated_at),
      metadata: {
        account_uuid: conv.account?.uuid,
      },
    }
  }

  private parseMessage(msg: ClaudeMessage): ParsedMessage {
    const role = msg.sender === 'human' ? 'user' : 'assistant'

    // Extract content from text field or content blocks
    let content = msg.text ?? ''
    if (!content && msg.content && msg.content.length > 0) {
      content = msg.content
        .filter((block) => block.type === 'text' && block.text)
        .map((block) => block.text!)
        .join('\n')
    }

    return {
      id: msg.uuid ?? generateId(),
      role,
      content,
      createdAt: this.safeISO(msg.created_at),
      metadata: {
        has_attachments: Boolean(msg.attachments?.length) || Boolean(msg.files?.length),
      },
    }
  }

  private safeISO(dateStr: string | undefined): string | undefined {
    if (!dateStr) return undefined
    try {
      return new Date(dateStr).toISOString()
    } catch {
      return undefined
    }
  }
}
