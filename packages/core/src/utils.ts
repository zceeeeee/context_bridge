import { randomUUID } from 'crypto'

export function generateId(): string {
  return randomUUID()
}

export function formatDate(date: Date = new Date()): string {
  return date.toISOString()
}

export function safeJsonParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T
  } catch {
    return fallback
  }
}
