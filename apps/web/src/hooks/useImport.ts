import { useState, useCallback, useRef } from 'react'

/** Mirrors ImportProgressInfo from the parsers package */
export interface ImportProgressInfo {
  phase: 'scanning' | 'uploading' | 'parsing' | 'normalizing' | 'deduplicating' | 'saving' | 'done'
  total: number
  processed: number
  skipped: number
  failed: number
  currentFile?: string
  platform?: string
  errors: Array<{ itemIndex: number; message: string; rawInput?: string }>
  percent: number
}

export interface ImportError {
  itemIndex: number
  message: string
  rawInput?: string
}

export interface ImportResultData {
  id?: string
  status: 'pending' | 'running' | 'completed' | 'failed' | 'partial'
  platform?: string
  totalItems: number
  processedItems: number
  failedItems: number
  skippedItems: number
  errors: ImportError[]
}

export interface ImportHistoryEntry {
  id: string
  fileName: string
  platform?: string
  status: ImportResultData['status']
  totalItems: number
  processedItems: number
  failedItems: number
  skippedItems: number
  startedAt: string
  completedAt?: string
}

export type SupportedPlatform = 'auto' | 'chatgpt' | 'claude' | 'gemini' | 'codex'

export interface UseImportState {
  /** Current import progress (null when idle) */
  progress: ImportProgressInfo | null
  /** Latest import result */
  result: ImportResultData | null
  /** Whether an import is in progress */
  isImporting: boolean
  /** Import history entries */
  history: ImportHistoryEntry[]
  /** Selected platform override */
  platform: SupportedPlatform
  /** Set platform override */
  setPlatform: (p: SupportedPlatform) => void
  /** Start an import from files */
  importFiles: (files: File[]) => Promise<void>
  /** Clear current result */
  clearResult: () => void
}

/**
 * Hook for managing import state, progress, and history.
 *
 * Uploads files to the backend via POST /upload, then polls
 * GET /import/:taskId for progress until completion.
 */
export function useImport(): UseImportState {
  const [progress, setProgress] = useState<ImportProgressInfo | null>(null)
  const [result, setResult] = useState<ImportResultData | null>(null)
  const [isImporting, setIsImporting] = useState(false)
  const [history, setHistory] = useState<ImportHistoryEntry[]>(() => loadHistory())
  const [platform, setPlatform] = useState<SupportedPlatform>('auto')
  const abortRef = useRef<AbortController | null>(null)

  const importFiles = useCallback(
    async (files: File[]) => {
      if (isImporting) return

      setIsImporting(true)
      setResult(null)
      setProgress({
        phase: 'scanning',
        total: files.length,
        processed: 0,
        skipped: 0,
        failed: 0,
        errors: [],
        percent: 0,
      })

      abortRef.current = new AbortController()

      const API_BASE = 'http://localhost:3000'
      let processed = 0
      let failed = 0
      let skipped = 0
      const allErrors: ImportError[] = []

      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        setProgress({
          phase: 'uploading',
          total: files.length,
          processed,
          skipped,
          failed,
          currentFile: file.name,
          errors: allErrors,
          percent: Math.round(((processed + skipped) / files.length) * 100),
        })

        try {
          const formData = new FormData()
          formData.append('file', file)
          if (platform !== 'auto') {
            formData.append('platform', platform)
          }

          const uploadRes = await fetch(`${API_BASE}/upload`, {
            method: 'POST',
            body: formData,
          })

          if (!uploadRes.ok) {
            const errBody = await uploadRes.json().catch(() => ({}))
            throw new Error(errBody.error || `Upload failed: ${uploadRes.status}`)
          }

          const { taskId } = await uploadRes.json()

          // Poll for completion
          setProgress({
            phase: 'parsing',
            total: files.length,
            processed,
            skipped,
            failed,
            currentFile: file.name,
            errors: allErrors,
            percent: Math.round(((processed + skipped) / files.length) * 100),
          })

          let taskStatus = 'running'
          let attempts = 0
          while (taskStatus === 'running' && attempts < 60) {
            await new Promise((resolve) => setTimeout(resolve, 1000))
            const statusRes = await fetch(`${API_BASE}/import/${taskId}`)
            if (statusRes.ok) {
              const taskData = await statusRes.json()
              taskStatus = taskData.status
            }
            attempts++
          }

          if (taskStatus === 'completed' || taskStatus === 'partial') {
            processed++
          } else {
            failed++
            allErrors.push({
              itemIndex: i,
              message: `Import ${taskStatus} after polling`,
            })
          }
        } catch (err) {
          failed++
          allErrors.push({
            itemIndex: i,
            message: err instanceof Error ? err.message : String(err),
          })
        }
      }

      setProgress({
        phase: 'done',
        total: files.length,
        processed,
        skipped,
        failed,
        errors: allErrors,
        percent: 100,
      })

      const importResult: ImportResultData = {
        status: failed === 0 ? 'completed' : processed > 0 ? 'partial' : 'failed',
        platform: platform === 'auto' ? undefined : platform,
        totalItems: files.length,
        processedItems: processed,
        failedItems: failed,
        skippedItems: skipped,
        errors: allErrors,
      }

      setResult(importResult)

      // Add to history
      const entry: ImportHistoryEntry = {
        id: crypto.randomUUID(),
        fileName: files.map((f) => f.name).join(', '),
        platform: importResult.platform,
        status: importResult.status,
        totalItems: importResult.totalItems,
        processedItems: importResult.processedItems,
        failedItems: importResult.failedItems,
        skippedItems: importResult.skippedItems,
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
      }

      const updatedHistory = [entry, ...history].slice(0, 50) // Keep last 50
      setHistory(updatedHistory)
      saveHistory(updatedHistory)

      setIsImporting(false)
      abortRef.current = null
    },
    [isImporting, platform, history],
  )

  const clearResult = useCallback(() => {
    setResult(null)
    setProgress(null)
  }, [])

  return {
    progress,
    result,
    isImporting,
    history,
    platform,
    setPlatform,
    importFiles,
    clearResult,
  }
}

// ==================== Utilities ====================

const HISTORY_KEY = 'context-bridge-import-history'

function loadHistory(): ImportHistoryEntry[] {
  try {
    const stored = localStorage.getItem(HISTORY_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

function saveHistory(entries: ImportHistoryEntry[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(entries))
  } catch {
    // localStorage may be full or unavailable
  }
}
