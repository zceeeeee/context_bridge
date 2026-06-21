import { useApi } from '../hooks/useApi'
import { useNavigate } from 'react-router-dom'

interface HealthData { status: string; version: string; timestamp: string }
interface ConversationData { id: string; platform: string; title: string; tags: string[]; createdAt: string; updatedAt: string }
interface ConversationsResponse { data: ConversationData[]; total: number }

export default function Dashboard() {
  const navigate = useNavigate()
  const { data: health } = useApi<HealthData>('/health')
  const { data: conversations, loading } = useApi<ConversationsResponse>('/conversations?limit=5')

  const platformColors: Record<string, string> = {
    chatgpt: '#10a37f',
    claude: '#d97706',
    gemini: '#4285f4',
    codex: '#8b5cf6',
  }

  return (
    <div style={styles.page}>
      <h2 style={styles.title}>Dashboard</h2>

      {/* Status Cards */}
      <div style={styles.cardRow}>
        <div style={styles.card}>
          <div style={styles.cardLabel}>Server Status</div>
          <div style={{ ...styles.cardValue, color: health?.status === 'ok' ? '#10b981' : '#ef4444' }}>
            {health?.status === 'ok' ? '● Connected' : '● Disconnected'}
          </div>
          {health?.version && <div style={styles.cardSub}>v{health.version}</div>}
        </div>
        <div style={styles.card}>
          <div style={styles.cardLabel}>Total Conversations</div>
          <div style={styles.cardValue}>{conversations?.total ?? '-'}</div>
        </div>
        <div style={styles.card}>
          <div style={styles.cardLabel}>Platforms</div>
          <div style={styles.cardValue}>{new Set(conversations?.data?.map(c => c.platform)).size ?? '-'}</div>
        </div>
      </div>

      {/* Recent Conversations */}
      <div style={styles.section}>
        <div style={styles.sectionHeader}>
          <h3 style={styles.sectionTitle}>Recent Conversations</h3>
          <button style={styles.linkBtn} onClick={() => navigate('/library')}>View All →</button>
        </div>
        {loading ? (
          <div style={styles.loading}>Loading...</div>
        ) : conversations?.data?.length ? (
          <div style={styles.convList}>
            {conversations.data.map((conv) => (
              <div key={conv.id} style={styles.convItem} onClick={() => navigate('/library')}>
                <div style={styles.convPlatform}>
                  <span style={{ ...styles.platformDot, backgroundColor: platformColors[conv.platform] || '#999' }} />
                  {conv.platform}
                </div>
                <div style={styles.convTitle}>{conv.title}</div>
                <div style={styles.convTime}>{new Date(conv.updatedAt).toLocaleDateString()}</div>
              </div>
            ))}
          </div>
        ) : (
          <div style={styles.empty}>No conversations yet. Import some data to get started.</div>
        )}
      </div>

      {/* Quick Actions */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>Quick Actions</h3>
        <div style={styles.actionRow}>
          <button style={styles.actionBtn} onClick={() => navigate('/import')}>📥 Import Data</button>
          <button style={styles.actionBtn} onClick={() => navigate('/search')}>🔍 Search</button>
          <button style={styles.actionBtn} onClick={() => navigate('/memory')}>🧠 Memory</button>
        </div>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: { maxWidth: '900px' },
  title: { fontSize: '24px', fontWeight: 700, color: '#1a1a2e', marginBottom: '24px' },
  cardRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '32px' },
  card: { backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '20px' },
  cardLabel: { fontSize: '13px', color: '#6b7280', marginBottom: '8px' },
  cardValue: { fontSize: '28px', fontWeight: 700, color: '#1a1a2e' },
  cardSub: { fontSize: '12px', color: '#9ca3af', marginTop: '4px' },
  section: { marginBottom: '32px' },
  sectionHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' },
  sectionTitle: { fontSize: '18px', fontWeight: 600, color: '#1a1a2e', margin: 0 },
  linkBtn: { background: 'none', border: 'none', color: '#3b82f6', cursor: 'pointer', fontSize: '14px' },
  convList: { display: 'flex', flexDirection: 'column', gap: '8px' },
  convItem: { display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px', backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', cursor: 'pointer', transition: 'border-color 0.2s' },
  convPlatform: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#6b7280', minWidth: '80px' },
  platformDot: { width: '8px', height: '8px', borderRadius: '50%', display: 'inline-block' },
  convTitle: { flex: 1, fontSize: '14px', fontWeight: 500, color: '#1f2937', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const },
  convTime: { fontSize: '12px', color: '#9ca3af' },
  loading: { padding: '20px', textAlign: 'center' as const, color: '#6b7280' },
  empty: { padding: '40px', textAlign: 'center' as const, color: '#9ca3af', backgroundColor: '#f9fafb', borderRadius: '8px' },
  actionRow: { display: 'flex', gap: '12px' },
  actionBtn: { padding: '12px 24px', backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', cursor: 'pointer', fontSize: '14px', fontWeight: 500, transition: 'all 0.2s' },
}
