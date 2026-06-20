import { MemoryType, generateId } from '@context-bridge/core'
import type { Conversation, Message } from '@context-bridge/core'
import type { LLMClient } from './llm/client.js'
import { buildMemoryExtractionPrompt, MEMORY_EXTRACTION_SCHEMA } from './llm/prompts.js'

export interface ExtractedMemory {
  id: string
  type: MemoryType
  content: string
  confidence: number
  sourceConversations: string[]
}

export interface MemoryExtractorOptions {
  /** Minimum confidence threshold (default: 0.5) */
  minConfidence?: number
}

interface LLMExtractedMemory {
  type: string
  content: string
  confidence: number
}

interface LLMExtractionResult {
  memories: LLMExtractedMemory[]
}

const VALID_MEMORY_TYPES = new Set(Object.values(MemoryType))

export class MemoryExtractor {
  private llm: LLMClient
  private minConfidence: number

  constructor(llm: LLMClient, options?: MemoryExtractorOptions) {
    this.llm = llm
    this.minConfidence = options?.minConfidence ?? 0.5
  }

  /**
   * Extract reusable memories from a conversation.
   * Filters out memories with confidence below the threshold.
   */
  async extract(
    conversation: Conversation,
    messages: Message[],
  ): Promise<ExtractedMemory[]> {
    if (messages.length === 0) {
      return []
    }

    const prompt = buildMemoryExtractionPrompt(
      conversation.title,
      conversation.platform,
      messages.map((m) => ({
        role: m.role,
        content: m.content.slice(0, 800),
      })),
    )

    const result = await this.llm.completeJSON<LLMExtractionResult>(
      prompt,
      { name: 'memory_extraction', schema: MEMORY_EXTRACTION_SCHEMA },
      { maxTokens: 4096, temperature: 0.1 },
    )

    return result.memories
      .filter((m) => this.isValidMemory(m))
      .filter((m) => m.confidence >= this.minConfidence)
      .map((m) => ({
        id: generateId(),
        type: m.type as MemoryType,
        content: m.content,
        confidence: Math.round(m.confidence * 100) / 100,
        sourceConversations: [conversation.id],
      }))
  }

  /**
   * Validate that a memory has a valid type.
   */
  private isValidMemory(memory: LLMExtractedMemory): boolean {
    return (
      VALID_MEMORY_TYPES.has(memory.type as MemoryType) &&
      typeof memory.content === 'string' &&
      memory.content.length > 0 &&
      typeof memory.confidence === 'number' &&
      memory.confidence >= 0 &&
      memory.confidence <= 1
    )
  }
}
