import type { ImportError } from '@context-bridge/core'

/**
 * Progress information emitted during an import operation.
 */
export interface ImportProgressInfo {
  /** Current phase of the import */
  phase: 'scanning' | 'parsing' | 'normalizing' | 'deduplicating' | 'saving' | 'done'

  /** Total number of items to process */
  total: number

  /** Number of items processed so far */
  processed: number

  /** Number of items skipped (duplicate/incremental) */
  skipped: number

  /** Number of items that failed */
  failed: number

  /** Name of the file currently being processed (if applicable) */
  currentFile?: string

  /** Platform detected for the current import (if applicable) */
  platform?: string

  /** Accumulated errors so far */
  errors: ImportError[]

  /** Overall progress percentage (0-100) */
  percent: number
}

/**
 * Callback function type for import progress reporting.
 * Called multiple times during a single import operation.
 */
export type ProgressCallback = (progress: ImportProgressInfo) => void

/**
 * Create an ImportProgressInfo with computed percent.
 */
export function createProgressInfo(
  phase: ImportProgressInfo['phase'],
  total: number,
  processed: number,
  skipped: number,
  failed: number,
  errors: ImportError[],
  currentFile?: string,
  platform?: string,
): ImportProgressInfo {
  const effectiveTotal = Math.max(total, processed + skipped + failed)
  const percent = effectiveTotal > 0
    ? Math.round(((processed + skipped) / effectiveTotal) * 100)
    : 0

  return {
    phase,
    total,
    processed,
    skipped,
    failed,
    errors,
    currentFile,
    platform,
    percent: Math.min(percent, 100),
  }
}
