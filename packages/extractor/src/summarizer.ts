import type { Conversation, Message } from '@context-bridge/core'
import type { LLMClient } from './llm/client.js'
import {
  buildConversationSummaryPrompt,
  buildProjectSummaryPrompt,
} from './llm/prompts.js'

export interface SummarizerOptions {
  /** Max messages to include (first N + last N) */
  windowSize?: number
  /** Max characters per message content */
  maxMessageChars?: number
}

const DEFAULT_OPTIONS: Required<SummarizerOptions> = {
  windowSize: 5,
  maxMessageChars: 500,
}

export class Summarizer {
  private llm: LLMClient
  private options: Required<SummarizerOptions>

  constructor(llm: LLMClient, options?: SummarizerOptions) {
    this.llm = llm
    this.options = { ...DEFAULT_OPTIONS, ...options }
  }

  /**
   * Generate a concise summary for a single conversation.
   * Uses a sliding window: first N + last N messages.
   */
  async summarizeConversation(
    conversation: Conversation,
    messages: Message[],
  ): Promise<string> {
    if (messages.length === 0) {
      return conversation.title
    }

    const windowMessages = this.selectWindow(messages)

    const prompt = buildConversationSummaryPrompt(
      conversation.title,
      conversation.platform,
      windowMessages.map((m) => ({
        role: m.role,
        content: m.content.slice(0, this.options.maxMessageChars),
      })),
    )

    const summary = await this.llm.complete(prompt, {
      maxTokens: 512,
      temperature: 0.3,
    })

    return summary.trim()
  }

  /**
   * Generate a project-level summary from multiple conversation summaries.
   */
  async summarizeProject(
    projectName: string,
    conversations: Array<{
      title: string
      summary: string
      platform: string
      createdAt: string
    }>,
  ): Promise<string> {
    if (conversations.length === 0) {
      return projectName
    }

    if (conversations.length === 1) {
      return conversations[0].summary
    }

    const prompt = buildProjectSummaryPrompt(projectName, conversations)

    const summary = await this.llm.complete(prompt, {
      maxTokens: 1024,
      temperature: 0.3,
    })

    return summary.trim()
  }

  /**
   * Select a window of messages: first N + last N.
   */
  private selectWindow(messages: Message[]): Message[] {
    const { windowSize } = this.options

    if (messages.length <= windowSize * 2) {
      return messages
    }

    const first = messages.slice(0, windowSize)
    const last = messages.slice(-windowSize)
    return [...first, ...last]
  }
}
