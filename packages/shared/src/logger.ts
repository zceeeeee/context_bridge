import pino from 'pino'

const LOG_LEVEL = process.env.LOG_LEVEL || 'info'

/**
 * Create a named logger instance.
 * Usage: const logger = createLogger('server')
 */
export function createLogger(name: string): pino.Logger {
  return pino({
    name,
    level: LOG_LEVEL,
    transport: process.env.NODE_ENV !== 'production'
      ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:standard' } }
      : undefined,
  })
}

/**
 * Default logger for quick usage.
 */
export const logger = createLogger('context-bridge')
