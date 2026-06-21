import { describe, it, expect } from 'vitest'
import { ParserRegistry } from '../src/parsers/parser-registry.js'

describe('ParserRegistry', () => {
  it('should create default registry with all parsers', () => {
    const registry = ParserRegistry.createDefault()
    const platforms = registry.listPlatforms()
    expect(platforms).toContain('chatgpt')
    expect(platforms).toContain('claude')
    expect(platforms).toContain('gemini')
    expect(platforms).toContain('codex')
  })

  it('should register and retrieve parsers', () => {
    const registry = new ParserRegistry()
    const platforms = registry.listPlatforms()
    expect(platforms).toHaveLength(0)
  })

  it('should detect ChatGPT format', () => {
    const registry = ParserRegistry.createDefault()
    const data = {
      title: 'Test',
      create_time: 1717574400,
      mapping: {
        root: { id: 'root', children: ['msg1'], message: null },
        msg1: {
          id: 'msg1',
          parent: 'root',
          children: [],
          message: {
            id: 'msg1',
            author: { role: 'user' },
            content: { parts: ['Hello'] },
            create_time: 1717574400,
          },
        },
      },
    }
    const result = registry.autoParse(data)
    expect(result.platform).toBe('chatgpt')
    expect(result.conversations).toHaveLength(1)
    expect(result.conversations[0].title).toBe('Test')
  })

  it('should detect generic JSON format as fallback', () => {
    const registry = ParserRegistry.createDefault()
    const data = { messages: [{ role: 'user', content: 'Hi' }] }
    const result = registry.autoParse(data)
    expect(result.conversations.length).toBeGreaterThan(0)
  })

  it('should throw for unparseable data', () => {
    const registry = ParserRegistry.createDefault()
    expect(() => registry.autoParse('not valid json at all')).toThrow()
  })

  it('should parse with specific platform parser', () => {
    const registry = ParserRegistry.createDefault()
    const data = {
      title: 'Claude Chat',
      uuid: 'abc-123',
      chat_messages: [
        { sender: 'human', content: [{ type: 'text', text: 'Hello' }] },
        { sender: 'assistant', content: [{ type: 'text', text: 'Hi there' }] },
      ],
    }
    const result = registry.parseWith('claude', data)
    expect(result).toHaveLength(1)
    expect(result[0].messages).toHaveLength(2)
  })
})
