import type { LLMClient } from './client.js'
import { OpenAIClient } from './openai-client.js'
import { AnthropicClient } from './anthropic-client.js'

export type LLMProvider = 'openai' | 'anthropic'

/**
 * Create an LLM client from environment variables.
 *
 * Expected env vars:
 *   LLM_PROVIDER  - 'openai' | 'anthropic' (default: 'openai')
 *   OPENAI_API_KEY
 *   OPENAI_BASE_URL   (optional)
 *   OPENAI_MODEL      (optional, default: 'gpt-4o-mini')
 *   ANTHROPIC_API_KEY
 *   ANTHROPIC_BASE_URL (optional)
 *   ANTHROPIC_MODEL    (optional, default: 'claude-sonnet-4-20250514')
 */
export function createLLMClient(providerOverride?: LLMProvider): LLMClient {
  const provider: LLMProvider = providerOverride ?? (process.env.LLM_PROVIDER as LLMProvider) ?? 'openai'

  switch (provider) {
    case 'openai': {
      const apiKey = process.env.OPENAI_API_KEY
      if (!apiKey) {
        throw new Error('OPENAI_API_KEY environment variable is required for OpenAI provider')
      }
      return new OpenAIClient({
        apiKey,
        baseURL: process.env.OPENAI_BASE_URL,
        model: process.env.OPENAI_MODEL,
      })
    }

    case 'anthropic': {
      const apiKey = process.env.ANTHROPIC_API_KEY
      if (!apiKey) {
        throw new Error('ANTHROPIC_API_KEY environment variable is required for Anthropic provider')
      }
      return new AnthropicClient({
        apiKey,
        baseURL: process.env.ANTHROPIC_BASE_URL,
        model: process.env.ANTHROPIC_MODEL,
      })
    }

    default:
      throw new Error(`Unsupported LLM provider: ${provider}`)
  }
}
