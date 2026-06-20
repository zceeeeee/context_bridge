import { useRef, useCallback } from 'react'
import { useDragDrop } from '../hooks/useDragDrop'
import { useImport, type SupportedPlatform } from '../hooks/useImport'
import ImportProgress from '../components/ImportProgress'
import ImportHistory from '../components/ImportHistory'

const ACCEPTED_EXTENSIONS = ['.json', '.jsonl', '.zip', '.html', '.htm']

const PLATFORM_OPTIONS: { value: SupportedPlatform; label: string }[] = [
  { value: 'auto', label: 'Auto-detect' },
  { value: 'chatgpt', label: 'ChatGPT' },
  { value: 'claude', label: 'Claude' },
  { value: 'gemini', label: 'Gemini' },
  { value: 'codex', label: 'Codex' },
]

export default function Import() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const {
    progress,
    result,
    isImporting,
    history,
    platform,
    setPlatform,
    importFiles,
    clearResult,
  } = useImport()

  const handleFiles = useCallback(
    (files: File[]) => {
      if (!isImporting) {
        importFiles(files)
      }
    },
    [isImporting, importFiles],
  )

  const { isDragging, onDragEnter, onDragLeave, onDragOver, onDrop } = useDragDrop({
    accept: ACCEPTED_EXTENSIONS,
    onFiles: handleFiles,
  })

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? [])
      if (files.length > 0) {
        handleFiles(files)
      }
      // Reset input so the same file can be selected again
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    },
    [handleFiles],
  )

  const handleBrowse = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  return (
    <div style={styles.page}>
      <h2 style={styles.title}>Import</h2>
      <p style={styles.subtitle}>
        Import conversations from ChatGPT, Claude, Gemini, Codex, and more.
      </p>

      {/* Platform selector */}
      <div style={styles.platformRow}>
        <label style={styles.platformLabel}>Platform:</label>
        <select
          style={styles.platformSelect}
          value={platform}
          onChange={(e) => setPlatform(e.target.value as SupportedPlatform)}
          disabled={isImporting}
        >
          {PLATFORM_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Drop zone */}
      <div
        style={{
          ...styles.dropZone,
          ...(isDragging ? styles.dropZoneActive : {}),
        }}
        onDragEnter={onDragEnter}
        onDragLeave={onDragLeave}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onClick={handleBrowse}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ACCEPTED_EXTENSIONS.join(',')}
          onChange={handleFileInput}
          style={styles.fileInput}
        />

        <div style={styles.dropIcon}>
          {isDragging ? '📂' : '📁'}
        </div>

        <div style={styles.dropText}>
          {isDragging
            ? 'Drop files here'
            : 'Drag & drop files here, or click to browse'}
        </div>

        <div style={styles.dropHint}>
          Supports: .json, .jsonl, .zip, .html, .htm
        </div>
      </div>

      {/* Progress */}
      {(progress || result) && (
        <div style={styles.progressSection}>
          <ImportProgress progress={progress} result={result} />
          {result && (
            <button style={styles.clearBtn} onClick={clearResult}>
              Clear
            </button>
          )}
        </div>
      )}

      {/* History */}
      <ImportHistory entries={history} />
    </div>
  )
}

// ==================== Styles ====================

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: '720px',
  },
  title: {
    fontSize: '24px',
    fontWeight: 700,
    color: '#1a1a2e',
    marginBottom: '4px',
  },
  subtitle: {
    fontSize: '14px',
    color: '#666',
    marginBottom: '24px',
  },
  platformRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '16px',
  },
  platformLabel: {
    fontSize: '14px',
    fontWeight: 500,
    color: '#333',
  },
  platformSelect: {
    padding: '8px 12px',
    borderRadius: '6px',
    border: '1px solid #d0d0d0',
    fontSize: '14px',
    color: '#333',
    backgroundColor: '#fff',
    outline: 'none',
    cursor: 'pointer',
  },
  dropZone: {
    border: '2px dashed #d0d0d0',
    borderRadius: '12px',
    padding: '48px 24px',
    textAlign: 'center' as const,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    backgroundColor: '#fafafa',
  },
  dropZoneActive: {
    borderColor: '#3498db',
    backgroundColor: '#ebf5fb',
  },
  fileInput: {
    display: 'none',
  },
  dropIcon: {
    fontSize: '48px',
    marginBottom: '12px',
  },
  dropText: {
    fontSize: '16px',
    fontWeight: 500,
    color: '#333',
    marginBottom: '8px',
  },
  dropHint: {
    fontSize: '13px',
    color: '#999',
  },
  progressSection: {
    position: 'relative' as const,
  },
  clearBtn: {
    position: 'absolute',
    top: '20px',
    right: '20px',
    padding: '4px 12px',
    fontSize: '12px',
    color: '#666',
    backgroundColor: '#f0f0f0',
    border: '1px solid #d0d0d0',
    borderRadius: '4px',
    cursor: 'pointer',
  },
}
