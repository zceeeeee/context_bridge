import type { ImportHistoryEntry } from '../hooks/useImport'

interface ImportHistoryProps {
  entries: ImportHistoryEntry[]
}

export default function ImportHistory({ entries }: ImportHistoryProps) {
  if (entries.length === 0) {
    return (
      <div style={styles.empty}>
        <p style={styles.emptyText}>No imports yet. Upload files above to get started.</p>
      </div>
    )
  }

  return (
    <div style={styles.container}>
      <h3 style={styles.title}>Import History</h3>
      <div style={styles.list}>
        {entries.map((entry) => (
          <div key={entry.id} style={styles.item}>
            <div style={styles.itemMain}>
              <div style={styles.itemFileName}>{entry.fileName}</div>
              <div style={styles.itemMeta}>
                <span style={statusBadgeStyle(entry.status)}>
                  {entry.status}
                </span>
                {entry.platform && (
                  <span style={styles.platformTag}>{entry.platform}</span>
                )}
                <span style={styles.itemTime}>
                  {formatTime(entry.startedAt)}
                </span>
              </div>
            </div>
            <div style={styles.itemStats}>
              <span style={styles.statItem}>
                {entry.processedItems} processed
              </span>
              {entry.skippedItems > 0 && (
                <span style={{ ...styles.statItem, color: '#f39c12' }}>
                  {entry.skippedItems} skipped
                </span>
              )}
              {entry.failedItems > 0 && (
                <span style={{ ...styles.statItem, color: '#e74c3c' }}>
                  {entry.failedItems} failed
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ==================== Utilities ====================

function formatTime(isoString: string): string {
  try {
    const date = new Date(isoString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMin = Math.floor(diffMs / 60000)

    if (diffMin < 1) return 'just now'
    if (diffMin < 60) return `${diffMin}m ago`

    const diffHours = Math.floor(diffMin / 60)
    if (diffHours < 24) return `${diffHours}h ago`

    const diffDays = Math.floor(diffHours / 24)
    if (diffDays < 7) return `${diffDays}d ago`

    return date.toLocaleDateString()
  } catch {
    return isoString
  }
}

function statusBadgeStyle(status: string): React.CSSProperties {
  const color = status === 'completed' ? '#27ae60' : status === 'failed' ? '#e74c3c' : '#f39c12'
  const bg = status === 'completed' ? '#eafaf1' : status === 'failed' ? '#fdedec' : '#fef9e7'
  return {
    fontSize: '11px',
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    padding: '1px 6px',
    borderRadius: '3px',
    color,
    backgroundColor: bg,
  }
}

// ==================== Styles ====================

const styles: Record<string, React.CSSProperties> = {
  container: {
    marginTop: '32px',
  },
  title: {
    fontSize: '16px',
    fontWeight: 600,
    color: '#333',
    marginBottom: '12px',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  item: {
    backgroundColor: '#fff',
    border: '1px solid #e0e0e0',
    borderRadius: '8px',
    padding: '12px 16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemMain: {
    flex: 1,
    minWidth: 0,
  },
  itemFileName: {
    fontSize: '14px',
    fontWeight: 500,
    color: '#333',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
    marginBottom: '4px',
  },
  itemMeta: {
    display: 'flex',
    gap: '8px',
    alignItems: 'center',
    fontSize: '12px',
  },
  platformTag: {
    fontSize: '11px',
    color: '#666',
    padding: '1px 6px',
    borderRadius: '3px',
    backgroundColor: '#f0f0f0',
  },
  itemTime: {
    color: '#999',
  },
  itemStats: {
    display: 'flex',
    gap: '12px',
    fontSize: '12px',
    color: '#666',
  },
  statItem: {},
  empty: {
    backgroundColor: '#fff',
    border: '1px dashed #d0d0d0',
    borderRadius: '8px',
    padding: '32px',
    textAlign: 'center' as const,
    marginTop: '32px',
  },
  emptyText: {
    fontSize: '14px',
    color: '#999',
  },
}
