import { useState } from 'react'
import { useApi } from '../hooks/useApi'

interface Conversation {
  id: string; platform: string; title: string; summary?: string;
  tags: string[]; createdAt: string; updatedAt: string
}
interface ConversationsResponse { data: Conversation[]; total: number; limit: number; offset: number }

export default function Library() {
  const [page, setPage] = useState(0)
  const [platform, setPlatform] = useState('')
  const limit = 20
  const url = `/conversations?limit=${limit}&offset=${page * limit}${platform ? `&platform=${platform}` : ''}`
  const { data, loading, error } = useApi<ConversationsResponse>(url, [page, platform])

  const platformColors: Record<string, string> = {
    chatgpt: '#10a37f', claude: '#d97706', gemini: '#4285f4', codex: '#8b5cf6',
  }

  const totalPages = data ? Math.ceil(data.total / limit) : 0

  return (
    <div style={styles.page}>
      <h2 style={styles.title}>Library</h2>
      <p style={styles.subtitle}>{data?.total ?? 0} conversations</p>

      {/* Filters */}
      <div style={styles.filters}>
        {['', 'chatgpt', 'claude', 'gemini', 'codex'].map((p) => (
          <button key={p} style={{ ...styles.filterBtn, ...(platform === p ? styles.filterActive : {}) }}
            onClick={() => { setPlatform(p); setPage(0) }}>
            {p || 'All'}
          </button>
        ))}
      </div>

      {error && <div style={styles.error}>{error}</div>}

      {loading ? (
        <div style={styles.loading}>Loading...</div>
      ) : data?.data?.length ? (
        <>
          <div style={styles.list}>
            {data.data.map((conv) => (
              <div key={conv.id} style={styles.item}>
                <div style={styles.itemHeader}>
                  <span style={{ ...styles.dot, backgroundColor: platformColors[conv.platform] || '#999' }} />
                  <span style={styles.platform}>{conv.platform}</span>
                  <span style={styles.time}>{new Date(conv.updatedAt).toLocaleDateString()}</span>
                </div>
                <div style={styles.itemTitle}>{conv.title}</div>
                {conv.summary && <div style={styles.itemSummary}>{conv.summary}</div>}
                {conv.tags.length > 0 && (
                  <div style={styles.tags}>
                    {conv.tags.map((tag, i) => <span key={i} style={styles.tag}>{tag}</span>)}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Pagination */}
          <div style={styles.pagination}>
            <button style={styles.pageBtn} disabled={page === 0} onClick={() => setPage(p => p - 1)}>← Prev</button>
            <span style={styles.pageInfo}>Page {page + 1} of {totalPages}</span>
            <button style={styles.pageBtn} disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>Next →</button>
          </div>
        </>
      ) : (
        <div style={styles.empty}>No conversations found. Try importing some data first.</div>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: { maxWidth: '900px' },
  title: { fontSize: '24px', fontWeight: 700, color: '#1a1a2e', marginBottom: '4px' },
  subtitle: { fontSize: '14px', color: '#6b7280', marginBottom: '20px' },
  filters: { display: 'flex', gap: '8px', marginBottom: '20px' },
  filterBtn: { padding: '6px 14px', border: '1px solid #e5e7eb', borderRadius: '6px', background: '#fff', cursor: 'pointer', fontSize: '13px', textTransform: 'capitalize' },
  filterActive: { backgroundColor: '#3b82f6', color: '#fff', borderColor: '#3b82f6' },
  error: { padding: '12px', backgroundColor: '#fef2f2', color: '#dc2626', borderRadius: '8px', marginBottom: '16px', fontSize: '14px' },
  loading: { padding: '40px', textAlign: 'center' as const, color: '#6b7280' },
  list: { display: 'flex', flexDirection: 'column' as const, gap: '12px' },
  item: { padding: '16px', backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '10px', cursor: 'pointer' },
  itemHeader: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' },
  dot: { width: '8px', height: '8px', borderRadius: '50%' },
  platform: { fontSize: '12px', color: '#6b7280', textTransform: 'capitalize' },
  time: { fontSize: '12px', color: '#9ca3af', marginLeft: 'auto' },
  itemTitle: { fontSize: '15px', fontWeight: 600, color: '#1f2937', marginBottom: '4px' },
  itemSummary: { fontSize: '13px', color: '#6b7280', lineHeight: '1.5' },
  tags: { display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' as const },
  tag: { padding: '2px 8px', backgroundColor: '#f3f4f6', borderRadius: '4px', fontSize: '11px', color: '#6b7280' },
  pagination: { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', marginTop: '24px' },
  pageBtn: { padding: '8px 16px', border: '1px solid #e5e7eb', borderRadius: '6px', background: '#fff', cursor: 'pointer', fontSize: '13px' },
  pageInfo: { fontSize: '13px', color: '#6b7280' },
  empty: { padding: '60px', textAlign: 'center' as const, color: '#9ca3af', backgroundColor: '#f9fafb', borderRadius: '8px' },
}
