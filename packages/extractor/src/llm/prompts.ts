/**
 * Prompt templates for the extraction pipeline.
 */

// ==================== Summarizer ====================

export function buildConversationSummaryPrompt(
  title: string,
  platform: string,
  messages: Array<{ role: string; content: string }>,
): string {
  const messageText = messages
    .map((m) => `[${m.role}]: ${m.content.slice(0, 500)}`)
    .join('\n')

  return `You are a concise summarizer. Summarize the following conversation in under 200 Chinese characters (or equivalent in the conversation's language).

Title: ${title}
Platform: ${platform}

Messages:
${messageText}

Requirements:
- Capture the main topic and key outcomes
- Note any decisions made or action items
- Keep it factual and concise
- Output ONLY the summary text, no formatting`
}

export function buildProjectSummaryPrompt(
  projectName: string,
  conversationSummaries: Array<{ title: string; summary: string; platform: string; createdAt: string }>,
): string {
  const summaryText = conversationSummaries
    .map((s) => `- [${s.platform}] ${s.title} (${s.createdAt}): ${s.summary}`)
    .join('\n')

  return `You are a concise summarizer. Create a project-level summary based on the following conversation summaries.

Project: ${projectName}
Conversations:
${summaryText}

Requirements:
- Synthesize the overall project purpose and progress
- Identify key themes and outcomes across conversations
- Under 300 Chinese characters (or equivalent)
- Output ONLY the summary text, no formatting`
}

// ==================== Memory Extractor ====================

export const MEMORY_EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    memories: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['preference', 'skill', 'workflow', 'constraint', 'decision', 'project'],
            description: 'The type of memory',
          },
          content: {
            type: 'string',
            description: 'The memory content, a clear and self-contained statement',
          },
          confidence: {
            type: 'number',
            minimum: 0,
            maximum: 1,
            description: 'Confidence score between 0 and 1',
          },
        },
        required: ['type', 'content', 'confidence'],
        additionalProperties: false,
      },
    },
  },
  required: ['memories'],
  additionalProperties: false,
}

export function buildMemoryExtractionPrompt(
  title: string,
  platform: string,
  messages: Array<{ role: string; content: string }>,
): string {
  const messageText = messages
    .map((m) => `[${m.role}]: ${m.content.slice(0, 800)}`)
    .join('\n')

  return `Analyze the following conversation and extract reusable memories.

Title: ${title}
Platform: ${platform}

Messages:
${messageText}

Extract memories of these types:
- preference: User's explicit preferences (e.g., "I prefer TypeScript over JavaScript")
- skill: Technical skills or tools the user knows or is learning
- workflow: Established processes or routines (e.g., "I always use pnpm")
- constraint: Limitations or rules the user follows (e.g., "Never use default exports")
- decision: Important decisions made (e.g., "Decided to use SQLite for storage")
- project: Project-related context (e.g., "Working on Context Bridge, a personal AI hub")

For each memory:
- Write a clear, self-contained statement
- Assign a confidence score (0-1) based on how explicitly it was stated
- Only extract memories that are reusable beyond this single conversation`
}

// ==================== Project Identifier ====================

export const PROJECT_IDENTIFICATION_SCHEMA = {
  type: 'object',
  properties: {
    projectName: {
      type: 'string',
      description: 'Identified project name, or "General" if no specific project',
    },
    description: {
      type: 'string',
      description: 'Brief project description',
    },
    confidence: {
      type: 'number',
      minimum: 0,
      maximum: 1,
      description: 'Confidence score between 0 and 1',
    },
    tags: {
      type: 'array',
      items: { type: 'string' },
      description: 'Relevant tags for this project',
    },
  },
  required: ['projectName', 'description', 'confidence', 'tags'],
  additionalProperties: false,
}

export function buildProjectIdentificationPrompt(
  title: string,
  platform: string,
  summary: string,
  tags: string[],
): string {
  return `Analyze the following conversation and identify which project it belongs to.

Title: ${title}
Platform: ${platform}
Summary: ${summary}
Tags: ${tags.join(', ')}

Determine:
1. The project name this conversation is most likely related to
2. A brief description of the project
3. Your confidence level (0-1)
4. Relevant tags

If the conversation is general/unrelated to any specific project, set projectName to "General" with low confidence.`
}

// ==================== Tag Generator ====================

export const TAG_GENERATION_SCHEMA = {
  type: 'object',
  properties: {
    tags: {
      type: 'array',
      items: { type: 'string' },
      minItems: 3,
      maxItems: 8,
      description: 'Generated tags for the conversation',
    },
  },
  required: ['tags'],
  additionalProperties: false,
}

export function buildTagGenerationPrompt(
  title: string,
  platform: string,
  messages: Array<{ role: string; content: string }>,
  existingTags: string[],
): string {
  const messageText = messages
    .map((m) => `[${m.role}]: ${m.content.slice(0, 300)}`)
    .join('\n')

  const existingTagText = existingTags.length > 0
    ? `\nExisting tags (consider reusing if relevant): ${existingTags.join(', ')}`
    : ''

  return `Generate 3-8 concise tags for the following conversation.

Title: ${title}
Platform: ${platform}
${existingTagText}

Messages (excerpt):
${messageText}

Requirements:
- Tags should be lowercase, single words or short phrases
- Cover the main topics, technologies, and themes
- Be specific enough to be useful for search
- Return as a JSON array of strings`
}

// ==================== Conversation Topic Clustering ====================

export const CLUSTERING_SCHEMA = {
  type: 'object',
  properties: {
    clusters: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Cluster/topic name',
          },
          conversationIds: {
            type: 'array',
            items: { type: 'string' },
            description: 'IDs of conversations in this cluster',
          },
        },
        required: ['name', 'conversationIds'],
        additionalProperties: false,
      },
    },
  },
  required: ['clusters'],
  additionalProperties: false,
}

export function buildClusteringPrompt(
  conversations: Array<{ id: string; title: string; summary: string; tags: string[] }>,
): string {
  const convText = conversations
    .map((c) => `- [${c.id}] ${c.title}: ${c.summary ?? 'No summary'} (tags: ${c.tags.join(', ')})`)
    .join('\n')

  return `Group the following conversations into topic clusters.

Conversations:
${convText}

Requirements:
- Group conversations that are about the same project or topic
- Each cluster should have a descriptive name
- A conversation can belong to at most one cluster
- Skip conversations that are truly standalone (don't force them into a cluster)
- Return conversation IDs as strings`
}
