import type { Conversation, Message } from '@context-bridge/core'
import type { LLMClient } from './llm/client.js'
import { buildTagGenerationPrompt, TAG_GENERATION_SCHEMA } from './llm/prompts.js'

export interface TagGeneratorOptions {
  /** Minimum number of tags (default: 3) */
  minTags?: number
  /** Maximum number of tags (default: 8) */
  maxTags?: number
}

interface LLMTagResult {
  tags: string[]
}

export class TagGenerator {
  private llm: LLMClient
  private minTags: number
  private maxTags: number

  constructor(llm: LLMClient, options?: TagGeneratorOptions) {
    this.llm = llm
    this.minTags = options?.minTags ?? 3
    this.maxTags = options?.maxTags ?? 8
  }

  /**
   * Generate tags for a conversation using LLM.
   * Returns 3-8 concise, lowercase tags.
   */
  async generateTags(
    conversation: Conversation,
    messages: Message[],
  ): Promise<string[]> {
    if (messages.length === 0) {
      return conversation.tags.length > 0 ? conversation.tags : ['general']
    }

    const prompt = buildTagGenerationPrompt(
      conversation.title,
      conversation.platform,
      messages.map((m) => ({
        role: m.role,
        content: m.content.slice(0, 300),
      })),
      conversation.tags,
    )

    const result = await this.llm.completeJSON<LLMTagResult>(
      prompt,
      { name: 'tag_generation', schema: TAG_GENERATION_SCHEMA },
      { maxTokens: 512, temperature: 0.3 },
    )

    return result.tags
      .map((tag) => tag.toLowerCase().trim())
      .filter((tag) => tag.length > 0 && tag.length <= 30)
      .slice(0, this.maxTags)
  }

  /**
   * Merge multiple tag arrays, deduplicate, and normalize.
   */
  mergeTags(...tagArrays: string[][]): string[] {
    const seen = new Set<string>()
    const merged: string[] = []

    for (const tags of tagArrays) {
      for (const tag of tags) {
        const normalized = tag.toLowerCase().trim()
        if (normalized.length > 0 && !seen.has(normalized)) {
          seen.add(normalized)
          merged.push(normalized)
        }
      }
    }

    return merged.slice(0, this.maxTags)
  }
}
