import { describe, it, expect } from 'vitest'
import { safeResolve, PathTraversalError } from '../src/utils/safePath.js'
import { resolve } from 'path'

describe('safeResolve', () => {
  const baseDir = '/data/imports'

  it('should resolve a simple relative path', () => {
    const result = safeResolve(baseDir, 'conversations.json')
    expect(result).toBe(resolve(baseDir, 'conversations.json'))
  })

  it('should resolve nested relative paths', () => {
    const result = safeResolve(baseDir, 'subdir/file.json')
    expect(result).toBe(resolve(baseDir, 'subdir/file.json'))
  })

  it('should reject path traversal with ..', () => {
    expect(() => safeResolve(baseDir, '../../../etc/passwd')).toThrow(PathTraversalError)
  })

  it('should reject absolute paths', () => {
    expect(() => safeResolve(baseDir, '/etc/passwd')).toThrow(PathTraversalError)
  })

  it('should reject paths that escape via ..', () => {
    expect(() => safeResolve(baseDir, 'subdir/../../etc/passwd')).toThrow(PathTraversalError)
  })

  it('should accept paths with .. that stay within base', () => {
    const result = safeResolve(baseDir, 'subdir/../file.json')
    expect(result).toBe(resolve(baseDir, 'file.json'))
  })

  it('should reject empty string', () => {
    expect(() => safeResolve(baseDir, '')).toThrow()
  })

  it('should reject non-string input', () => {
    expect(() => safeResolve(baseDir, null as any)).toThrow()
  })
})
