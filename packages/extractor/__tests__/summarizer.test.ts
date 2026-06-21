import { describe, it, expect, vi } from 'vitest'
import { Summarizer } from '../src/summarizer.js'
import type { LLMClient } from '../src/llm/client.js'
import type { Conversation, Message } from '@context-bridge/core'
import { Platform } from '@context-bridge/core'

function createMockLLM(response: string): LLMClient {
  return {
    complete: vi.fn().mockResolvedValue(response),
    completeJSON: vi.fn().mockResolvedValue({}),
  }
}

function createMessages(count: number): Message[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `msg-${i}`,
    conversationId: 'conv-1',
    role: i % 2 === 0 ? 'user' as const : 'assistant' as const,
    content: `Message ${i} content`,
    blocks: [],
    attachments: [],
    createdAt: '2024-01-01T00:00:00Z',
  }))
}

describe('Summarizer', () => {
  const conversation: Conversation = {
    id: 'conv-1',
    platform: Platform.ChatGPT,
    title: 'Test Conversation',
    tags: [],
    messageCount: 10,
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
    importedAt: '2024-01-01',
  }

  it('should return title for empty messages', async () => {
    const llm = createMockLLM('')
    const summarizer = new Summarizer(llm)
    const result = await summarizer.summarizeConversation(conversation, [])
    expect(result).toBe('Test Conversation')
  })

  it('should call LLM with windowed messages', async () => {
    const llm = createMockLLM('This is a summary')
    const summarizer = new Summarizer(llm, { windowSize: 2 })
    const messages = createMessages(10)
    const result = await summarizer.summarizeConversation(conversation, messages)
    expect(result).toBe('This is a summary')
    expect(llm.complete).toHaveBeenCalledOnce()
  })

  it('should not window small conversations', async () => {
    const llm = createMockLLM('Short summary')
    const summarizer = new Summarizer(llm, { windowSize: 5 })
    const messages = createMessages(4)
    await summarizer.summarizeConversation(conversation, messages)
    expect(llm.complete).toHaveBeenCalledOnce()
  })

  it('should truncate long messages', async () => {
    const llm = createMockLLM('Summary')
    const summarizer = new Summarizer(llm, { maxMessageChars: 10 })
    const messages: Message[] = [{
      id: 'm1', conversationId: 'c1', role: 'user',
      content: 'A very long message that should be truncated to the configured limit',
      blocks: [], attachments: [], createdAt: '2024-01-01',
    }]
    await summarizer.summarizeConversation(conversation, messages)
    const call = (llm.complete as any).mock.calls[0]
    // Content should be truncated to 10 chars: "A very lon"
    expect(call[0]).toContain('A very lon')
    expect(call[0]).not.toContain('configured limit')
  })
})
