import { ProjectStatus, generateId, formatDate } from '@context-bridge/core'
import type { Conversation } from '@context-bridge/core'
import type { LLMClient } from './llm/client.js'
import {
  buildProjectIdentificationPrompt,
  buildClusteringPrompt,
  PROJECT_IDENTIFICATION_SCHEMA,
  CLUSTERING_SCHEMA,
} from './llm/prompts.js'

export interface IdentifiedProject {
  name: string
  description: string
  confidence: number
  tags: string[]
  status: ProjectStatus
}

export interface ProjectCluster {
  name: string
  conversationIds: string[]
}

/** 30 days in milliseconds */
const ACTIVE_THRESHOLD_MS = 30 * 24 * 60 * 60 * 1000

export class ProjectIdentifier {
  private llm: LLMClient

  constructor(llm: LLMClient) {
    this.llm = llm
  }

  /**
   * Identify the project a conversation belongs to.
   * Infers project status based on conversation recency.
   */
  async identifyProject(
    conversation: Conversation,
    summary: string,
    tags: string[],
  ): Promise<IdentifiedProject> {
    const prompt = buildProjectIdentificationPrompt(
      conversation.title,
      conversation.platform,
      summary,
      tags,
    )

    const result = await this.llm.completeJSON<{
      projectName: string
      description: string
      confidence: number
      tags: string[]
    }>(
      prompt,
      { name: 'project_identification', schema: PROJECT_IDENTIFICATION_SCHEMA },
      { maxTokens: 1024, temperature: 0.1 },
    )

    const status = this.inferStatus(conversation.updatedAt)

    return {
      name: result.projectName,
      description: result.description,
      confidence: Math.round(result.confidence * 100) / 100,
      tags: result.tags,
      status,
    }
  }

  /**
   * Cluster conversations by topic similarity.
   * Returns groups of related conversations.
   */
  async clusterConversations(
    conversations: Array<{
      id: string
      title: string
      summary: string
      tags: string[]
    }>,
  ): Promise<ProjectCluster[]> {
    if (conversations.length === 0) {
      return []
    }

    if (conversations.length === 1) {
      return [
        {
          name: conversations[0].title,
          conversationIds: [conversations[0].id],
        },
      ]
    }

    const prompt = buildClusteringPrompt(conversations)

    const result = await this.llm.completeJSON<{ clusters: ProjectCluster[] }>(
      prompt,
      { name: 'conversation_clustering', schema: CLUSTERING_SCHEMA },
      { maxTokens: 4096, temperature: 0.1 },
    )

    return result.clusters
  }

  /**
   * Infer project status based on last update time.
   * Active if updated within 30 days, otherwise archived.
   */
  private inferStatus(updatedAt: string): ProjectStatus {
    const lastUpdate = new Date(updatedAt).getTime()
    const now = Date.now()

    if (isNaN(lastUpdate)) {
      return ProjectStatus.Active
    }

    return now - lastUpdate < ACTIVE_THRESHOLD_MS
      ? ProjectStatus.Active
      : ProjectStatus.Archived
  }
}
