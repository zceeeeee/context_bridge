import Anthropic from '@anthropic-ai/sdk'
import type { LLMClient, CompletionOptions, JSONSchemaDefinition } from './client.js'
import { withRetry } from './retry.js'

export interface AnthropicClientConfig {
  apiKey: string
  baseURL?: string
  model?: string
}

/** LLM client implementation using the Anthropic API. */
export class AnthropicClient implements LLMClient {
  private client: Anthropic
  private defaultModel: string

  constructor(config: AnthropicClientConfig) {
    this.client = new Anthropic({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
    })
    this.defaultModel = config.model ?? 'claude-sonnet-4-20250514'
  }

  async complete(prompt: string, options?: CompletionOptions): Promise<string> {
    return withRetry(async () => {
      const response = await this.client.messages.create({
        model: this.defaultModel,
        max_tokens: options?.maxTokens ?? 2048,
        temperature: options?.temperature ?? 0.3,
        system: options?.system,
        messages: [{ role: 'user', content: prompt }],
      })

      const textBlock = response.content.find((block) => block.type === 'text')
      if (!textBlock || textBlock.type !== 'text') {
        throw new Error('Anthropic returned no text content')
      }
      return textBlock.text
    })
  }

  async completeJSON<T = unknown>(
    prompt: string,
    schema: JSONSchemaDefinition,
    options?: CompletionOptions,
  ): Promise<T> {
    return withRetry(async () => {
      const systemPrompt = [
        options?.system,
        `You must respond with valid JSON that matches this schema: ${JSON.stringify(schema.schema)}`,
        'Respond ONLY with the JSON object, no markdown fences or explanation.',
      ]
        .filter(Boolean)
        .join('\n\n')

      const response = await this.client.messages.create({
        model: this.defaultModel,
        max_tokens: options?.maxTokens ?? 4096,
        temperature: options?.temperature ?? 0.1,
        system: systemPrompt,
        messages: [{ role: 'user', content: prompt }],
      })

      const textBlock = response.content.find((block) => block.type === 'text')
      if (!textBlock || textBlock.type !== 'text') {
        throw new Error('Anthropic returned no text content')
      }

      // Strip markdown fences if present
      let jsonText = textBlock.text.trim()
      if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '')
      }

      try {
        return JSON.parse(jsonText) as T
      } catch {
        throw new Error(`Failed to parse Anthropic JSON response: ${jsonText.slice(0, 200)}`)
      }
    })
  }
}
