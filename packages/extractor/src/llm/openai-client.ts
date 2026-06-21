import OpenAI from 'openai'
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions'
import type { LLMClient, CompletionOptions, JSONSchemaDefinition } from './client.js'
import { withRetry } from './retry.js'

export interface OpenAIClientConfig {
  apiKey: string
  baseURL?: string
  model?: string
}

/** LLM client implementation using the OpenAI API. */
export class OpenAIClient implements LLMClient {
  private client: OpenAI
  private defaultModel: string

  constructor(config: OpenAIClientConfig) {
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
    })
    this.defaultModel = config.model ?? 'gpt-4o-mini'
  }

  async complete(prompt: string, options?: CompletionOptions): Promise<string> {
    const messages: ChatCompletionMessageParam[] = []

    if (options?.system) {
      messages.push({ role: 'system', content: options.system })
    }
    messages.push({ role: 'user', content: prompt })

    return withRetry(async () => {
      const response = await this.client.chat.completions.create({
        model: this.defaultModel,
        messages,
        max_tokens: options?.maxTokens ?? 2048,
        temperature: options?.temperature ?? 0.3,
      })

      const content = response.choices[0]?.message?.content
      if (!content) {
        throw new Error('OpenAI returned empty response')
      }
      return content
    })
  }

  async completeJSON<T = unknown>(
    prompt: string,
    schema: JSONSchemaDefinition,
    options?: CompletionOptions,
  ): Promise<T> {
    const messages: ChatCompletionMessageParam[] = []

    if (options?.system) {
      messages.push({ role: 'system', content: options.system })
    }
    messages.push({ role: 'user', content: prompt })

    return withRetry(async () => {
      const response = await this.client.chat.completions.create({
        model: this.defaultModel,
        messages,
        max_tokens: options?.maxTokens ?? 4096,
        temperature: options?.temperature ?? 0.1,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: schema.name,
            description: schema.description,
            strict: true,
            schema: schema.schema as Record<string, unknown>,
          },
        },
      })

      const content = response.choices[0]?.message?.content
      if (!content) {
        throw new Error('OpenAI returned empty response')
      }

      try {
        return JSON.parse(content) as T
      } catch {
        throw new Error(`Failed to parse OpenAI JSON response: ${content.slice(0, 200)}`)
      }
    })
  }
}
