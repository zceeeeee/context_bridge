import { useState } from 'react'
import { useApi } from '../hooks/useApi'

interface MemoryItem {
  id: string; type: string; content: string; confidence: number;
  sourceConversations: string[]; createdAt: string; updatedAt: string
}
interface MemoriesResponse { data: MemoryItem[]; total: number }

const memoryTypeLabels: Record<string, string> = {
  preference: '🎯 Preference', skill: '💡 Skill', workflow: '🔄 Workflow',
  constraint: '🚫 Constraint', decision: '✅ Decision', project: '📁 Project', fact: '📌 Fact',
}

const memoryTypeColors: Record<string, string> = {
  preference: '#dbeafe', skill: '#fef3c7', workflow: '#d1fae5',
  constraint: '#fee2e2', decision: '#e0e7ff', project: '#f3e8ff', fact: '#fce7f3',
}

export default function Memory() {
  const [typeFilter, setTypeFilter] = useState('')
  const [minConfidence, setMinConfidence] = useState(0)
  const url = `/extract/memory${typeFilter ? `?type=${typeFilter}` : ''}${minConfidence > 0 ? `${typeFilter ? '&' : '?'}minConfidence=${minConfidence}` : ''}`
  const { data, loading, error } = useApi<MemoriesResponse>(url, [typeFilter, minConfidence])

  const types = ['', 'preference', 'skill', 'workflow', 'constraint', 'decision', 'project', 'fact']

  return (
    <div style={styles.page}>
      <h2 style={styles.title}>Memory</h2>
      <p style={styles.subtitle}>{data?.total ?? 0} memories extracted</p>

      {/* Filters */}
      <div style={styles.filters}>
        <div style={styles.filterGroup}>
          <label style={styles.filterLabel}>Type:</label>
          {types.map((t) => (
            <button key={t} style={{ ...styles.filterBtn, ...(typeFilter === t ? styles.filterActive : {}) }}
              onClick={() => setTypeFilter(t)}>
              {t ? memoryTypeLabels[t]?.split(' ')[1] || t : 'All'}
            </button>
          ))}
        </div>
        <div style={styles.filterGroup}>
          <label style={styles.filterLabel}>Min Confidence:</label>
          <input type="range" min="0" max="1" step="0.1" value={minConfidence}
            onChange={(e) => setMinConfidence(parseFloat(e.target.value))} />
          <span style={styles.confidenceValue}>{minConfidence.toFixed(1)}</span>
        </div>
      </div>

      {error && <div style={styles.error}>{error}</div>}

      {loading ? (
        <div style={styles.loading}>Loading...</div>
      ) : data?.data?.length ? (
        <div style={styles.list}>
          {data.data.map((mem) => (
            <div key={mem.id} style={styles.item}>
              <div style={styles.itemHeader}>
                <span style={{ ...styles.typeBadge, backgroundColor: memoryTypeColors[mem.type] || '#f3f4f6' }}>
                  {memoryTypeLabels[mem.type] || mem.type}
                </span>
                <span style={styles.confidence}>
                  {(mem.confidence * 100).toFixed(0)}% confidence
                </span>
              </div>
              <div style={styles.content}>{mem.content}</div>
              <div style={styles.meta}>
                Source: {mem.sourceConversations.length} conversation(s)
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={styles.empty}>No memories found. Import conversations and run extraction to generate memories.</div>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: { maxWidth: '900px' },
  title: { fontSize: '24px', fontWeight: 700, color: '#1a1a2e', marginBottom: '4px' },
  subtitle: { fontSize: '14px', color: '#6b7280', marginBottom: '20px' },
  filters: { display: 'flex', flexDirection: 'column' as const, gap: '12px', marginBottom: '20px', padding: '16px', backgroundColor: '#f9fafb', borderRadius: '8px' },
  filterGroup: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' as const },
  filterLabel: { fontSize: '13px', color: '#6b7280', fontWeight: 500 },
  filterBtn: { padding: '4px 10px', border: '1px solid #e5e7eb', borderRadius: '4px', background: '#fff', cursor: 'pointer', fontSize: '12px' },
  filterActive: { backgroundColor: '#3b82f6', color: '#fff', borderColor: '#3b82f6' },
  confidenceValue: { fontSize: '13px', color: '#6b7280', minWidth: '30px' },
  error: { padding: '12px', backgroundColor: '#fef2f2', color: '#dc2626', borderRadius: '8px', marginBottom: '16px', fontSize: '14px' },
  loading: { padding: '40px', textAlign: 'center' as const, color: '#6b7280' },
  list: { display: 'flex', flexDirection: 'column' as const, gap: '12px' },
  item: { padding: '16px', backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '10px' },
  itemHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' },
  typeBadge: { padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 500 },
  confidence: { fontSize: '12px', color: '#6b7280' },
  content: { fontSize: '14px', color: '#1f2937', lineHeight: '1.6', marginBottom: '8px' },
  meta: { fontSize: '12px', color: '#9ca3af' },
  empty: { padding: '60px', textAlign: 'center' as const, color: '#9ca3af', backgroundColor: '#f9fafb', borderRadius: '8px' },
}
