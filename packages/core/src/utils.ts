import { randomUUID } from 'crypto'

/** Generate a new UUID v4 identifier. */
export function generateId(): string {
  return randomUUID()
}

/** Format a Date to ISO 8601 string. Defaults to the current time. */
export function formatDate(date: Date = new Date()): string {
  return date.toISOString()
}

/** Safely parse a JSON string, returning the fallback value if parsing fails. */
export function safeJsonParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T
  } catch {
    return fallback
  }
}
