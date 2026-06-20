import { resolve, relative, isAbsolute } from 'path'

/**
 * Error thrown when a path traversal attempt is detected.
 */
export class PathTraversalError extends Error {
  constructor(userInput: string) {
    super(`Path traversal detected: "${userInput}" escapes the allowed directory`)
    this.name = 'PathTraversalError'
  }
}

/**
 * Resolve a user-supplied path against a base directory, rejecting any attempt
 * to escape the base via ".." or absolute paths.
 *
 * @param baseDir - The allowed root directory (e.g. process.env.CONTEXT_BRIDGE_DATA_DIR || './data')
 * @param userInput - The raw path string from user input
 * @returns The resolved absolute path guaranteed to be inside baseDir
 * @throws {PathTraversalError} if the resolved path escapes baseDir
 */
export function safeResolve(baseDir: string, userInput: string): string {
  if (!userInput || typeof userInput !== 'string') {
    throw new Error('Path must be a non-empty string')
  }

  // Reject null-byte injection
  if (userInput.includes('\0')) {
    throw new PathTraversalError(userInput)
  }

  // Reject absolute paths outright
  if (isAbsolute(userInput)) {
    throw new PathTraversalError(userInput)
  }

  // Resolve both paths (resolve already normalizes)
  const resolvedBase = resolve(baseDir)
  const resolvedPath = resolve(resolvedBase, userInput)

  // Compute relative path from base to resolved target
  const rel = relative(resolvedBase, resolvedPath)

  // If relative path starts with ".." it escapes the base
  if (rel.startsWith('..') || isAbsolute(rel)) {
    throw new PathTraversalError(userInput)
  }

  return resolvedPath
}
