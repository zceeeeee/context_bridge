import { Platform, generateId } from '@context-bridge/core'
import type { Parser, ParsedConversation, ParsedMessage } from './parser-interface.js'

/**
 * Codex CLI history format.
 *
 * Codex CLI (OpenAI) stores conversation history as JSONL or JSON files.
 * Each line/object represents a session with messages.
 *
 * Format 1 - Session log (JSONL):
 *   { "session_id": "...", "messages": [...], "created_at": "...", "task": "..." }
 *
 * Format 2 - History file (JSON array):
 *   [{ "id": "...", "prompt": "...", "response": "...", "timestamp": "..." }]
 *
 * Format 3 - Log directory with per-session JSON files:
 *   { "session": { "id": "...", "messages": [...] } }
 */

interface CodexMessage {
  role?: string
  content?: string
  text?: string
  message?: string
  timestamp?: string
  created_at?: string
  create_time?: number
}

interface CodexSession {
  session_id?: string
  id?: string
  task?: string
  title?: string
  prompt?: string
  response?: string
  created_at?: string
  timestamp?: string
  create_time?: number
  messages?: CodexMessage[]
  // Log format with input/output
  input?: string
  output?: string
  // Nested session wrapper
  session?: CodexSession
}

/** Parser for OpenAI Codex CLI conversation history format. */
export class CodexParser implements Parser {
  readonly platform = Platform.Codex

  canParse(data: string | object): boolean {
    try {
      const parsed = typeof data === 'string' ? JSON.parse(data) : data
      const sessions = this.extractSessions(parsed)
      if (sessions.length === 0) return false
      return this.isCodexSession(sessions[0])
    } catch {
      return false
    }
  }

  parse(data: string | object): ParsedConversation[] {
    const parsed = typeof data === 'string' ? JSON.parse(data) : data
    const sessions = this.extractSessions(parsed)

    return sessions
      .filter((s) => this.isCodexSession(s))
      .map((s) => this.parseSession(s))
  }

  private extractSessions(parsed: unknown): CodexSession[] {
    if (Array.isArray(parsed)) {
      return parsed as CodexSession[]
    }
    if (typeof parsed === 'object' && parsed !== null) {
      const obj = parsed as Record<string, unknown>

      // Nested session wrapper
      if (obj.session && typeof obj.session === 'object') {
        return [obj.session as CodexSession]
      }

      // Array inside a wrapper
      if (Array.isArray(obj.sessions)) return obj.sessions as CodexSession[]
      if (Array.isArray(obj.history)) return obj.history as CodexSession[]
      if (Array.isArray(obj.entries)) return obj.entries as CodexSession[]

      // Single session object
      if (obj.messages || obj.task || obj.prompt || obj.input) {
        return [obj as CodexSession]
      }
    }
    return []
  }

  private isCodexSession(obj: unknown): obj is CodexSession {
    if (typeof obj !== 'object' || obj === null) return false
    const session = obj as Record<string, unknown>

    // Has messages array (standard format)
    if (Array.isArray(session.messages)) return true

    // Has task + messages or task + response
    if (typeof session.task === 'string') return true

    // Has prompt + response (simple format)
    if (typeof session.prompt === 'string' || typeof session.input === 'string') return true

    // Nested session
    if (session.session && typeof session.session === 'object') return true

    return false
  }

  private parseSession(session: CodexSession): ParsedConversation {
    // Unwrap nested session
    const inner = session.session ?? session
    const id = inner.session_id ?? inner.id ?? generateId()
    const messages = this.extractMessages(inner)
    const title = inner.task ?? inner.title ?? this.inferTitle(messages)

    return {
      id,
      platform: Platform.Codex,
      title,
      messages,
      createdAt: this.parseTimestamp(
        inner.created_at ?? inner.timestamp ?? inner.create_time,
      ),
      updatedAt: this.parseTimestamp(
        inner.created_at ?? inner.timestamp ?? inner.create_time,
      ),
      metadata: {
        source: 'codex_cli',
        task: inner.task,
      },
    }
  }

  private extractMessages(session: CodexSession): ParsedMessage[] {
    // Standard messages array
    if (Array.isArray(session.messages) && session.messages.length > 0) {
      return session.messages
        .map((msg) => this.parseMessage(msg))
        .filter((m): m is ParsedMessage => m !== null)
    }

    // prompt + response format
    if (session.prompt || session.input) {
      const userContent = session.prompt ?? session.input ?? ''
      const assistantContent = session.response ?? session.output ?? ''

      const msgs: ParsedMessage[] = []
      if (userContent) {
        msgs.push(this.createMessage('user', userContent, session.created_at ?? session.timestamp))
      }
      if (assistantContent) {
        msgs.push(this.createMessage('assistant', assistantContent, session.created_at ?? session.timestamp))
      }
      return msgs
    }

    return []
  }

  private parseMessage(msg: CodexMessage): ParsedMessage | null {
    const role = this.normalizeRole(msg.role ?? 'user')
    const content = msg.content ?? msg.text ?? msg.message ?? ''

    if (!content.trim()) return null

    return {
      id: generateId(),
      role,
      content: content.trim(),
      createdAt: this.parseTimestamp(
        msg.timestamp ?? msg.created_at ?? msg.create_time,
      ),
    }
  }

  private createMessage(
    role: string,
    content: string,
    timestamp?: string | number,
  ): ParsedMessage {
    return {
      id: generateId(),
      role: this.normalizeRole(role),
      content,
      createdAt: this.parseTimestamp(timestamp),
    }
  }

  private normalizeRole(role: string): 'user' | 'assistant' | 'system' {
    const lower = role.toLowerCase()
    if (lower === 'user' || lower === 'human' || lower === 'prompt') return 'user'
    if (lower === 'assistant' || lower === 'ai' || lower === 'model' || lower === 'response') {
      return 'assistant'
    }
    if (lower === 'system') return 'system'
    return 'user'
  }

  private inferTitle(messages: ParsedMessage[]): string {
    const firstUser = messages.find((m) => m.role === 'user')
    if (firstUser) {
      const title = firstUser.content.slice(0, 60)
      return title.length < firstUser.content.length ? title + '...' : title
    }
    return 'Untitled Codex Session'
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
