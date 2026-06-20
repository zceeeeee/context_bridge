/**
 * LLM client abstraction layer.
 * Provides a unified interface for interacting with different LLM providers.
 */

export interface CompletionOptions {
  /** Maximum tokens to generate */
  maxTokens?: number
  /** Temperature (0-1) */
  temperature?: number
  /** System prompt */
  system?: string
}

export interface JSONSchemaDefinition {
  name: string
  description?: string
  schema: Record<string, unknown>
}

export interface LLMClient {
  /** Generate a text completion */
  complete(prompt: string, options?: CompletionOptions): Promise<string>

  /** Generate a JSON completion with schema enforcement */
  completeJSON<T = unknown>(
    prompt: string,
    schema: JSONSchemaDefinition,
    options?: CompletionOptions,
  ): Promise<T>
}
