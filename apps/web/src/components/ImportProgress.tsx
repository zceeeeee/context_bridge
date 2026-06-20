import type { ImportProgressInfo, ImportResultData } from '../hooks/useImport'

interface ImportProgressProps {
  progress: ImportProgressInfo | null
  result: ImportResultData | null
}

const phaseLabels: Record<string, string> = {
  scanning: 'Scanning files...',
  parsing: 'Parsing conversations...',
  normalizing: 'Normalizing data...',
  deduplicating: 'Checking duplicates...',
  saving: 'Saving to database...',
  done: 'Import complete',
}

export default function ImportProgress({ progress, result }: ImportProgressProps) {
  if (!progress && !result) return null

  const phase = progress?.phase ?? 'done'
  const percent = progress?.percent ?? (result ? 100 : 0)
  const processed = progress?.processed ?? result?.processedItems ?? 0
  const skipped = progress?.skipped ?? result?.skippedItems ?? 0
  const failed = progress?.failed ?? result?.failedItems ?? 0
  const total = progress?.total ?? result?.totalItems ?? 0
  const errors = progress?.errors ?? result?.errors ?? []
  const currentFile = progress?.currentFile

  const statusColor = failed > 0 ? '#e74c3c' : '#27ae60'

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <span style={{ ...styles.statusDot, backgroundColor: statusColor }} />
        <span style={styles.phaseLabel}>{phaseLabels[phase] ?? phase}</span>
      </div>

      {/* Progress bar */}
      <div style={styles.progressBarOuter}>
        <div
          style={{
            ...styles.progressBarInner,
            width: `${percent}%`,
            backgroundColor: failed > 0 ? '#e74c3c' : '#3498db',
          }}
        />
      </div>

      {/* Stats */}
      <div style={styles.stats}>
        <span style={styles.stat}>
          <strong>{processed}</strong> processed
        </span>
        {skipped > 0 && (
          <span style={{ ...styles.stat, color: '#f39c12' }}>
            <strong>{skipped}</strong> skipped
          </span>
        )}
        {failed > 0 && (
          <span style={{ ...styles.stat, color: '#e74c3c' }}>
            <strong>{failed}</strong> failed
          </span>
        )}
        <span style={styles.stat}>
          of {total} total
        </span>
      </div>

      {/* Current file */}
      {currentFile && phase !== 'done' && (
        <div style={styles.currentFile}>
          Processing: {currentFile}
        </div>
      )}

      {/* Error list */}
      {errors.length > 0 && (
        <div style={styles.errorContainer}>
          <div style={styles.errorHeader}>Errors ({errors.length})</div>
          <div style={styles.errorList}>
            {errors.slice(0, 10).map((err, i) => (
              <div key={i} style={styles.errorItem}>
                <span style={styles.errorIndex}>#{err.itemIndex}</span>
                <span style={styles.errorMessage}>{err.message}</span>
              </div>
            ))}
            {errors.length > 10 && (
              <div style={styles.errorMore}>
                ...and {errors.length - 10} more errors
              </div>
            )}
          </div>
        </div>
      )}

      {/* Result summary */}
      {result && (
        <div style={styles.resultSummary}>
          <span style={resultStatusStyle(result.status)}>
            {result.status.toUpperCase()}
          </span>
          {result.platform && (
            <span style={styles.platformBadge}>{result.platform}</span>
          )}
        </div>
      )}
    </div>
  )
}

function resultStatusStyle(status: string): React.CSSProperties {
  const color = status === 'completed' ? '#27ae60' : status === 'failed' ? '#e74c3c' : '#f39c12'
  const bg = status === 'completed' ? '#eafaf1' : status === 'failed' ? '#fdedec' : '#fef9e7'
  return {
    fontSize: '12px',
    fontWeight: 700,
    color,
    padding: '2px 8px',
    borderRadius: '4px',
    backgroundColor: bg,
  }
}

// ==================== Styles ====================

const styles: Record<string, React.CSSProperties> = {
  container: {
    backgroundColor: '#fff',
    border: '1px solid #e0e0e0',
    borderRadius: '8px',
    padding: '20px',
    marginTop: '16px',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '12px',
  },
  statusDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    display: 'inline-block',
  },
  phaseLabel: {
    fontSize: '14px',
    fontWeight: 600,
    color: '#333',
  },
  progressBarOuter: {
    width: '100%',
    height: '6px',
    backgroundColor: '#e9ecef',
    borderRadius: '3px',
    overflow: 'hidden',
    marginBottom: '12px',
  },
  progressBarInner: {
    height: '100%',
    borderRadius: '3px',
    transition: 'width 0.3s ease',
  },
  stats: {
    display: 'flex',
    gap: '16px',
    fontSize: '13px',
    color: '#666',
    marginBottom: '8px',
  },
  stat: {},
  currentFile: {
    fontSize: '12px',
    color: '#999',
    marginTop: '4px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  },
  errorContainer: {
    marginTop: '12px',
    borderTop: '1px solid #f0f0f0',
    paddingTop: '12px',
  },
  errorHeader: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#e74c3c',
    marginBottom: '8px',
  },
  errorList: {
    maxHeight: '160px',
    overflowY: 'auto' as const,
  },
  errorItem: {
    display: 'flex',
    gap: '8px',
    padding: '4px 0',
    fontSize: '12px',
    borderBottom: '1px solid #f8f8f8',
  },
  errorIndex: {
    color: '#999',
    minWidth: '30px',
  },
  errorMessage: {
    color: '#666',
    wordBreak: 'break-word' as const,
  },
  errorMore: {
    fontSize: '12px',
    color: '#999',
    padding: '4px 0',
  },
  resultSummary: {
    display: 'flex',
    gap: '8px',
    alignItems: 'center',
    marginTop: '12px',
    paddingTop: '12px',
    borderTop: '1px solid #f0f0f0',
  },
  platformBadge: {
    fontSize: '12px',
    color: '#666',
    padding: '2px 8px',
    borderRadius: '4px',
    backgroundColor: '#f0f0f0',
  },
}
