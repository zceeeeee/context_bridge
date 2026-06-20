import type { Platform } from '@context-bridge/core'
import { createLogger } from '@context-bridge/shared'
import type { Parser, ParsedConversation } from './parser-interface.js'
import { ChatGPTParser } from './chatgpt-parser.js'
import { ClaudeParser } from './claude-parser.js'
import { GeminiParser } from './gemini-parser.js'
import { CodexParser } from './codex-parser.js'
import { GenericJSONParser } from './generic-json-parser.js'

const logger = createLogger('parser-registry')

export class ParserRegistry {
  private parsers = new Map<Platform, Parser>()
  private fallbackParser: GenericJSONParser | null = null

  /**
   * Create a registry with all built-in parsers registered.
   * Registration order matters for auto-detection: more specific parsers first,
   * GenericJSONParser last as the fallback.
   */
  static createDefault(): ParserRegistry {
    const registry = new ParserRegistry()
    registry.register(new ChatGPTParser())
    registry.register(new ClaudeParser())
    registry.register(new GeminiParser())
    registry.register(new CodexParser())
    registry.setFallbackParser(new GenericJSONParser())
    return registry
  }

  register(parser: Parser): void {
    this.parsers.set(parser.platform, parser)
  }

  /**
   * Set a fallback parser used when no registered parser matches in autoParse.
   * GenericJSONParser is the typical fallback.
   */
  setFallbackParser(parser: GenericJSONParser): void {
    this.fallbackParser = parser
  }

  unregister(platform: Platform): boolean {
    return this.parsers.delete(platform)
  }

  getParser(platform: Platform): Parser | undefined {
    return this.parsers.get(platform)
  }

  listPlatforms(): Platform[] {
    return Array.from(this.parsers.keys())
  }

  /**
   * Auto-detect which parser can handle the given data and return parsed results.
   * Returns the first matching parser's results, or throws if none match.
   */
  autoParse(data: string | object): { platform: Platform; conversations: ParsedConversation[] } {
    for (const [platform, parser] of this.parsers) {
      try {
        if (parser.canParse(data)) {
          return { platform, conversations: parser.parse(data) }
        }
      } catch (err) {
        logger.debug({ parser: platform, error: err }, 'Parser failed, trying next')
        continue
      }
    }

    // Last resort: try the generic fallback parser
    if (this.fallbackParser) {
      try {
        if (this.fallbackParser.canParse(data)) {
          return { platform: this.fallbackParser.platform, conversations: this.fallbackParser.parse(data) }
        }
      } catch (err) {
        logger.debug({ error: err }, 'Fallback parser failed')
      }
    }

    throw new Error('No parser found that can handle this data')
  }

  /**
   * Parse data with a specific platform parser.
   */
  parseWith(platform: Platform, data: string | object): ParsedConversation[] {
    const parser = this.parsers.get(platform)
    if (!parser) {
      throw new Error(`No parser registered for platform: ${platform}`)
    }
    return parser.parse(data)
  }

  /**
   * Check which parsers can handle the data (returns all matching platforms).
   */
  detectPlatforms(data: string | object): Platform[] {
    const matches: Platform[] = []
    for (const [platform, parser] of this.parsers) {
      try {
        if (parser.canParse(data)) {
          matches.push(platform)
        }
      } catch (err) {
        logger.debug({ parser: platform, error: err }, 'Parser detection failed')
        continue
      }
    }
    return matches
  }
}
