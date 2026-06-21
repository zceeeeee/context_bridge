import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import {
  ConversationStore,
  MessageStore,
  MemoryStore,
  ProjectStore,
  initializeDatabase,
} from '@context-bridge/storage'
import {
  searchConversations,
  searchMessages,
  searchMemories,
  ContextPackBuilder,
} from '@context-bridge/search'
import { ExtractionPipeline, createLLMClient } from '@context-bridge/extractor'

// Initialize database
initializeDatabase()

const conversationStore = new ConversationStore()
const messageStore = new MessageStore()
const memoryStore = new MemoryStore()
const projectStore = new ProjectStore()
const contextPackBuilder = new ContextPackBuilder()

let pipeline: ExtractionPipeline | null = null
function getPipeline() {
  if (!pipeline) {
    const llm = createLLMClient()
    pipeline = new ExtractionPipeline(llm)
  }
  return pipeline
}

// ==================== MCP Server ====================

const server = new McpServer({
  name: 'context-bridge',
  version: '0.1.0',
})

// ==================== Tools ====================

// Tool 1: search_conversations
server.tool(
  'search_conversations',
  'Search across conversation titles, summaries, and tags',
  {
    query: z.string().describe('Search query'),
    platform: z.enum(['chatgpt', 'claude', 'gemini', 'codex']).optional().describe('Filter by platform'),
    limit: z.number().min(1).max(50).default(10).describe('Max results to return'),
  },
  async ({ query, platform, limit }) => {
    const trimmedQuery = query.trim()
    if (!trimmedQuery) {
      return {
        content: [{ type: 'text' as const, text: 'Query must not be empty' }],
        isError: true,
      }
    }
    const results = searchConversations({ query: trimmedQuery, limit, platform: platform as any })
    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(
            results.map((r) => ({
              id: r.item.id,
              title: r.item.title,
              platform: r.item.platform,
              summary: r.item.summary,
              tags: r.item.tags,
              rank: r.rank,
              snippet: r.snippet,
            })),
            null,
            2,
          ),
        },
      ],
    }
  },
)

// Tool 2: get_conversation
server.tool(
  'get_conversation',
  'Get a conversation by ID, optionally including messages',
  {
    id: z.string().describe('Conversation ID'),
    includeMessages: z.boolean().default(false).describe('Include messages in response'),
  },
  async ({ id, includeMessages }) => {
    const conversation = conversationStore.getById(id)
    if (!conversation) {
      return {
        content: [{ type: 'text' as const, text: `Conversation not found: ${id}` }],
        isError: true,
      }
    }

    let result: unknown = conversation
    if (includeMessages) {
      const messages = messageStore.getByConversationId(id)
      result = { ...conversation, messages }
    }

    return {
      content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
    }
  },
)

// Tool 3: search_memory
server.tool(
  'search_memory',
  'Search extracted memories (preferences, skills, workflows, decisions)',
  {
    query: z.string().describe('Search query'),
    type: z
      .enum(['preference', 'skill', 'workflow', 'constraint', 'decision', 'project', 'fact'])
      .optional()
      .describe('Filter by memory type'),
    minConfidence: z.number().min(0).max(1).default(0).describe('Minimum confidence threshold'),
    limit: z.number().min(1).max(50).default(10).describe('Max results'),
  },
  async ({ query, type, minConfidence, limit }) => {
    const trimmedQuery = query.trim()
    if (!trimmedQuery) {
      return {
        content: [{ type: 'text' as const, text: 'Query must not be empty' }],
        isError: true,
      }
    }
    const results = searchMemories({ query: trimmedQuery, limit, type: type as any })
    const filtered = results.filter((r) => r.item.confidence >= minConfidence)
    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(
            filtered.map((r) => ({
              id: r.item.id,
              type: r.item.type,
              content: r.item.content,
              confidence: r.item.confidence,
              rank: r.rank,
              snippet: r.snippet,
            })),
            null,
            2,
          ),
        },
      ],
    }
  },
)

// Tool 4: list_projects
server.tool(
  'list_projects',
  'List all projects with optional status filter',
  {
    status: z.enum(['active', 'archived']).optional().describe('Filter by project status'),
    limit: z.number().min(1).max(100).default(20).describe('Max results'),
  },
  async ({ status, limit }) => {
    let projects = status ? projectStore.getByStatus(status as any) : projectStore.getAll()
    projects = projects.slice(0, limit)

    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(
            projects.map((p) => ({
              id: p.id,
              name: p.name,
              description: p.description,
              status: p.status,
              conversationCount: p.conversationIds.length,
              artifactCount: p.artifactIds.length,
              tags: p.tags,
            })),
            null,
            2,
          ),
        },
      ],
    }
  },
)

// Tool 5: get_project_summary
server.tool(
  'get_project_summary',
  'Get detailed project information including linked conversations and memories',
  {
    id: z.string().describe('Project ID'),
  },
  async ({ id }) => {
    const project = projectStore.getById(id)
    if (!project) {
      return {
        content: [{ type: 'text' as const, text: `Project not found: ${id}` }],
        isError: true,
      }
    }

    const conversations = project.conversationIds
      .map((cid) => conversationStore.getById(cid))
      .filter((c): c is NonNullable<typeof c> => c !== null)

    const allMemories = memoryStore.getAll()
    const memories = allMemories.filter(
      (m) =>
        m.projectId === id ||
        m.sourceConversations.some((cid) => project.conversationIds.includes(cid)),
    )

    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(
            {
              project,
              conversations: conversations.map((c) => ({
                id: c.id,
                title: c.title,
                platform: c.platform,
                summary: c.summary,
              })),
              memories: memories.map((m) => ({
                id: m.id,
                type: m.type,
                content: m.content,
                confidence: m.confidence,
              })),
            },
            null,
            2,
          ),
        },
      ],
    }
  },
)

// Tool 6: get_context_pack
server.tool(
  'get_context_pack',
  'Build a token-budget-aware context pack from a query for LLM consumption',
  {
    query: z.string().describe('Search query to build context for'),
    maxTokens: z.number().min(100).max(32000).default(4000).describe('Maximum token budget'),
    includeProject: z.boolean().default(true).describe('Include related project info'),
  },
  async ({ query, maxTokens, includeProject }) => {
    const trimmedQuery = query.trim()
    if (!trimmedQuery) {
      return {
        content: [{ type: 'text' as const, text: 'Query must not be empty' }],
        isError: true,
      }
    }
    const pack = contextPackBuilder.build({
      query: trimmedQuery,
      maxTokens,
      includeProject,
    })

    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(pack, null, 2),
        },
      ],
    }
  },
)

// Tool 7: reprocess_conversation
server.tool(
  'reprocess_conversation',
  'Re-run extraction (summary, memory, tags) on an existing conversation',
  {
    id: z.string().describe('Conversation ID to reprocess'),
  },
  async ({ id }) => {
    const conversation = conversationStore.getById(id)
    if (!conversation) {
      return {
        content: [{ type: 'text' as const, text: `Conversation not found: ${id}` }],
        isError: true,
      }
    }

    try {
      const pipelineInstance = getPipeline()
      const result = await pipelineInstance.processConversation(id)
      return {
        content: [{
          type: 'text' as const,
          text: JSON.stringify({
            conversationId: id,
            summary: result.summary,
            memoryCount: result.memories.length,
            tagCount: result.tags.length,
            errors: result.errors,
          }, null, 2),
        }],
      }
    } catch (err) {
      return {
        content: [{ type: 'text' as const, text: `Extraction failed: ${err instanceof Error ? err.message : String(err)}` }],
        isError: true,
      }
    }
  },
)

// ==================== Start ====================

async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error('Context Bridge MCP server started')
}

main().catch((err) => {
  console.error('Failed to start MCP server:', err)
  process.exit(1)
})
