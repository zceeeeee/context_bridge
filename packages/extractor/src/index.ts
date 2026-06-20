// LLM Layer
export type { LLMClient, CompletionOptions, JSONSchemaDefinition } from './llm/client.js'
export { OpenAIClient } from './llm/openai-client.js'
export type { OpenAIClientConfig } from './llm/openai-client.js'
export { AnthropicClient } from './llm/anthropic-client.js'
export type { AnthropicClientConfig } from './llm/anthropic-client.js'
export { createLLMClient } from './llm/factory.js'
export type { LLMProvider } from './llm/factory.js'

// Prompt Templates
export {
  buildConversationSummaryPrompt,
  buildProjectSummaryPrompt,
  buildMemoryExtractionPrompt,
  buildProjectIdentificationPrompt,
  buildTagGenerationPrompt,
  buildClusteringPrompt,
  MEMORY_EXTRACTION_SCHEMA,
  PROJECT_IDENTIFICATION_SCHEMA,
  TAG_GENERATION_SCHEMA,
  CLUSTERING_SCHEMA,
} from './llm/prompts.js'

// Summarizer
export { Summarizer } from './summarizer.js'
export type { SummarizerOptions } from './summarizer.js'

// Memory Extractor
export { MemoryExtractor } from './memory-extractor.js'
export type { ExtractedMemory, MemoryExtractorOptions } from './memory-extractor.js'

// Project Identifier
export { ProjectIdentifier } from './project-identifier.js'
export type { IdentifiedProject, ProjectCluster } from './project-identifier.js'

// Tag Generator
export { TagGenerator } from './tag-generator.js'
export type { TagGeneratorOptions } from './tag-generator.js'

// Pipeline
export { ExtractionPipeline } from './pipeline.js'
export type { ExtractionResult, ExtractionError, BatchResult } from './pipeline.js'
