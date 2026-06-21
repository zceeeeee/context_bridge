import type { Conversation, Message } from '@context-bridge/core'
import { ConversationStore, MessageStore, MemoryStore, ProjectStore } from '@context-bridge/storage'
import type { LLMClient } from './llm/client.js'
import { Summarizer } from './summarizer.js'
import { MemoryExtractor, type ExtractedMemory } from './memory-extractor.js'
import { ProjectIdentifier, type IdentifiedProject } from './project-identifier.js'
import { TagGenerator } from './tag-generator.js'

export interface ExtractionResult {
  conversationId: string
  summary: string
  memories: ExtractedMemory[]
  project: IdentifiedProject | null
  tags: string[]
  errors: ExtractionError[]
}

export interface ExtractionError {
  step: 'summary' | 'memory' | 'project' | 'tags' | 'persist'
  message: string
}

export interface BatchResult {
  total: number
  successful: number
  failed: number
  results: ExtractionResult[]
}

/** Orchestrates the full extraction pipeline: summary, memory, project, tags, persist. */
export class ExtractionPipeline {
  private summarizer: Summarizer
  private memoryExtractor: MemoryExtractor
  private projectIdentifier: ProjectIdentifier
  private tagGenerator: TagGenerator

  private conversationStore: ConversationStore
  private messageStore: MessageStore
  private memoryStore: MemoryStore
  private projectStore: ProjectStore

  constructor(llm: LLMClient) {
    this.summarizer = new Summarizer(llm)
    this.memoryExtractor = new MemoryExtractor(llm)
    this.projectIdentifier = new ProjectIdentifier(llm)
    this.tagGenerator = new TagGenerator(llm)

    this.conversationStore = new ConversationStore()
    this.messageStore = new MessageStore()
    this.memoryStore = new MemoryStore()
    this.projectStore = new ProjectStore()
  }

  /**
   * Process a single conversation through the full extraction pipeline:
   * Summary -> Memory -> Project -> Tags -> Persist
   *
   * Each step is independent; a failure in one step does not block others.
   */
  async processConversation(conversationId: string): Promise<ExtractionResult> {
    const errors: ExtractionError[] = []

    // Load conversation and messages
    const conversation = this.conversationStore.getById(conversationId)
    if (!conversation) {
      return {
        conversationId,
        summary: '',
        memories: [],
        project: null,
        tags: [],
        errors: [{ step: 'persist', message: `Conversation ${conversationId} not found` }],
      }
    }

    const messages = this.messageStore.getByConversationId(conversationId)

    // Step 1: Summary
    let summary = ''
    try {
      summary = await this.summarizer.summarizeConversation(conversation, messages)
    } catch (err) {
      errors.push({
        step: 'summary',
        message: err instanceof Error ? err.message : String(err),
      })
    }

    // Step 2: Memory extraction
    let memories: ExtractedMemory[] = []
    try {
      memories = await this.memoryExtractor.extract(conversation, messages)
    } catch (err) {
      errors.push({
        step: 'memory',
        message: err instanceof Error ? err.message : String(err),
      })
    }

    // Step 3: Project identification
    let project: IdentifiedProject | null = null
    try {
      const currentTags = this.tagGenerator.mergeTags(
        conversation.tags,
        memories.flatMap((m) => []),
      )
      project = await this.projectIdentifier.identifyProject(
        conversation,
        summary || conversation.title,
        currentTags,
      )
    } catch (err) {
      errors.push({
        step: 'project',
        message: err instanceof Error ? err.message : String(err),
      })
    }

    // Step 4: Tag generation
    let tags: string[] = []
    try {
      tags = await this.tagGenerator.generateTags(conversation, messages)
    } catch (err) {
      errors.push({
        step: 'tags',
        message: err instanceof Error ? err.message : String(err),
      })
    }

    // Step 5: Persist results
    try {
      await this.persistResults(conversationId, {
        summary,
        memories,
        project,
        tags,
      })
    } catch (err) {
      errors.push({
        step: 'persist',
        message: err instanceof Error ? err.message : String(err),
      })
    }

    return {
      conversationId,
      summary,
      memories,
      project,
      tags,
      errors,
    }
  }

  /**
   * Process multiple conversations in batch.
   * Continues processing even if individual conversations fail.
   */
  async processBatch(conversationIds: string[]): Promise<BatchResult> {
    const results: ExtractionResult[] = []
    let successful = 0
    let failed = 0

    for (const id of conversationIds) {
      try {
        const result = await this.processConversation(id)
        results.push(result)

        if (result.errors.length === 0) {
          successful++
        } else {
          failed++
        }
      } catch (err) {
        failed++
        results.push({
          conversationId: id,
          summary: '',
          memories: [],
          project: null,
          tags: [],
          errors: [
            {
              step: 'persist',
              message: err instanceof Error ? err.message : String(err),
            },
          ],
        })
      }
    }

    return {
      total: conversationIds.length,
      successful,
      failed,
      results,
    }
  }

  /**
   * Persist extraction results to the database.
   */
  private async persistResults(
    conversationId: string,
    data: {
      summary: string
      memories: ExtractedMemory[]
      project: IdentifiedProject | null
      tags: string[]
    },
  ): Promise<void> {
    // Update conversation summary and tags
    const mergedTags = this.tagGenerator.mergeTags(
      this.conversationStore.getById(conversationId)?.tags ?? [],
      data.tags,
    )

    this.conversationStore.update(conversationId, {
      summary: data.summary,
      tags: mergedTags,
    })

    // Persist memories
    for (const memory of data.memories) {
      this.memoryStore.create({
        type: memory.type,
        content: memory.content,
        confidence: memory.confidence,
        sourceConversations: memory.sourceConversations,
      })
    }

    // Persist or update project
    if (data.project && data.project.name !== 'General') {
      const existingProjects = this.projectStore.getAll()
      const existing = existingProjects.find((p) => p.name === data.project!.name)

      if (existing) {
        // Add conversation to existing project
        const updatedConversationIds = [...new Set([...existing.conversationIds, conversationId])]
        this.projectStore.update(existing.id, {
          relatedConversations: updatedConversationIds,
        })
      } else {
        // Create new project
        this.projectStore.create({
          name: data.project.name,
          description: data.project.description,
          status: data.project.status,
          relatedConversations: [conversationId],
        })
      }
    }
  }
}
