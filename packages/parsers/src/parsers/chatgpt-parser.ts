import { Platform, generateId } from '@context-bridge/core'
import type { Parser, ParsedConversation, ParsedMessage } from './parser-interface.js'

interface ChatGPTMappingNode {
  id: string
  parent: string | null
  children: string[]
  message?: {
    id: string
    author: { role: string; name?: string }
    content: { content_type: string; parts?: string[]; text?: string }
    create_time?: number
    update_time?: number
    status?: string
    end_turn?: boolean
    weight?: number
    metadata?: Record<string, unknown>
  }
}

interface ChatGPTConversation {
  title?: string
  create_time?: number
  update_time?: number
  mapping: Record<string, ChatGPTMappingNode>
  conversation_id?: string
  current_node?: string
}

/** Parser for ChatGPT conversation export format (conversations.json). */
export class ChatGPTParser implements Parser {
  readonly platform = Platform.ChatGPT

  canParse(data: string | object): boolean {
    try {
      const parsed = typeof data === 'string' ? JSON.parse(data) : data
      // conversations.json is an array of conversation objects
      if (Array.isArray(parsed)) {
        return parsed.length > 0 && this.isChatGPTConversation(parsed[0])
      }
      // single conversation object
      return this.isChatGPTConversation(parsed)
    } catch {
      return false
    }
  }

  parse(data: string | object): ParsedConversation[] {
    const parsed = typeof data === 'string' ? JSON.parse(data) : data
    const conversations: ChatGPTConversation[] = Array.isArray(parsed) ? parsed : [parsed]

    return conversations
      .filter((c) => this.isChatGPTConversation(c))
      .map((c) => this.parseConversation(c))
  }

  private isChatGPTConversation(obj: unknown): obj is ChatGPTConversation {
    if (typeof obj !== 'object' || obj === null) return false
    const conv = obj as Record<string, unknown>
    return typeof conv.mapping === 'object' && conv.mapping !== null
  }

  private parseConversation(conv: ChatGPTConversation): ParsedConversation {
    const messages = this.extractMessages(conv.mapping)
    const id = conv.conversation_id ?? generateId()

    return {
      id,
      platform: Platform.ChatGPT,
      title: conv.title ?? 'Untitled Conversation',
      messages,
      createdAt: conv.create_time ? this.timestampToISO(conv.create_time) : undefined,
      updatedAt: conv.update_time ? this.timestampToISO(conv.update_time) : undefined,
      metadata: {
        current_node: conv.current_node,
      },
    }
  }

  /**
   * Walk the mapping tree from root to leaves, collecting messages in order.
   * The tree is a linked list via parent/children references.
   */
  private extractMessages(mapping: Record<string, ChatGPTMappingNode>): ParsedMessage[] {
    // Find the root node: a node whose parent is null but has children
    const rootNode = Object.values(mapping).find(
      (node) => node.parent === null && node.children.length > 0,
    )

    if (!rootNode) {
      // Fallback: try to collect all nodes with messages
      return Object.values(mapping)
        .filter((node) => node.message)
        .map((node) => this.nodeToMessage(node))
        .filter((msg): msg is ParsedMessage => msg !== null)
    }

    // BFS/DFS walk through the tree following children links
    const messages: ParsedMessage[] = []
    const visited = new Set<string>()
    const queue: string[] = [rootNode.id]

    while (queue.length > 0) {
      const nodeId = queue.shift()!
      if (visited.has(nodeId)) continue
      visited.add(nodeId)

      const node = mapping[nodeId]
      if (!node) continue

      if (node.message) {
        const msg = this.nodeToMessage(node)
        if (msg !== null) messages.push(msg)
      }

      // Add children to queue (preserve order)
      for (const childId of node.children) {
        if (!visited.has(childId)) {
          queue.push(childId)
        }
      }
    }

    return messages
  }

  private nodeToMessage(node: ChatGPTMappingNode): ParsedMessage | null {
    const msg = node.message
    if (!msg) return null

    const role = this.normalizeRole(msg.author.role)
    if (!role) return null

    // Extract content from parts or text
    let content = ''
    if (msg.content.parts && msg.content.parts.length > 0) {
      content = msg.content.parts.join('\n')
    } else if (msg.content.text) {
      content = msg.content.text
    }

    // Skip empty messages
    if (!content.trim()) return null

    return {
      id: msg.id ?? generateId(),
      role,
      content,
      createdAt: msg.create_time ? this.timestampToISO(msg.create_time) : undefined,
      parentMessageId: node.parent ?? undefined,
      metadata: {
        content_type: msg.content.content_type,
        end_turn: msg.end_turn,
        weight: msg.weight,
      },
    }
  }

  private normalizeRole(
    role: string,
  ): 'user' | 'assistant' | 'system' | null {
    switch (role) {
      case 'user':
        return 'user'
      case 'assistant':
        return 'assistant'
      case 'system':
        return 'system'
      default:
        return null
    }
  }

  private timestampToISO(ts: number): string {
    return new Date(ts * 1000).toISOString()
  }
}
