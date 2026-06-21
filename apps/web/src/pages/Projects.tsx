import { useApi } from '../hooks/useApi'

interface Project {
  id: string; name: string; description?: string; status: string;
  conversationIds: string[]; artifactIds: string[]; tags: string[];
  createdAt: string; updatedAt: string
}
interface ProjectsResponse { data: Project[]; total: number }

export default function Projects() {
  const { data, loading, error } = useApi<ProjectsResponse>('/projects')

  return (
    <div style={styles.page}>
      <h2 style={styles.title}>Projects</h2>
      <p style={styles.subtitle}>{data?.total ?? 0} projects identified</p>

      {error && <div style={styles.error}>{error}</div>}

      {loading ? (
        <div style={styles.loading}>Loading...</div>
      ) : data?.data?.length ? (
        <div style={styles.grid}>
          {data.data.map((proj) => (
            <div key={proj.id} style={styles.card}>
              <div style={styles.cardHeader}>
                <h3 style={styles.cardTitle}>{proj.name}</h3>
                <span style={{ ...styles.statusBadge, backgroundColor: proj.status === 'active' ? '#d1fae5' : '#f3f4f6' }}>
                  {proj.status}
                </span>
              </div>
              {proj.description && <p style={styles.cardDesc}>{proj.description}</p>}
              <div style={styles.cardStats}>
                <span>{proj.conversationIds.length} conversations</span>
                <span>{proj.artifactIds.length} artifacts</span>
              </div>
              {proj.tags.length > 0 && (
                <div style={styles.tags}>
                  {proj.tags.map((tag, i) => <span key={i} style={styles.tag}>{tag}</span>)}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div style={styles.empty}>No projects found. Projects are auto-detected from conversations.</div>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: { maxWidth: '900px' },
  title: { fontSize: '24px', fontWeight: 700, color: '#1a1a2e', marginBottom: '4px' },
  subtitle: { fontSize: '14px', color: '#6b7280', marginBottom: '20px' },
  error: { padding: '12px', backgroundColor: '#fef2f2', color: '#dc2626', borderRadius: '8px', marginBottom: '16px', fontSize: '14px' },
  loading: { padding: '40px', textAlign: 'center' as const, color: '#6b7280' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' },
  card: { padding: '20px', backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' },
  cardTitle: { fontSize: '16px', fontWeight: 600, color: '#1f2937', margin: 0 },
  statusBadge: { padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 500, textTransform: 'capitalize' },
  cardDesc: { fontSize: '13px', color: '#6b7280', lineHeight: '1.5', marginBottom: '12px' },
  cardStats: { display: 'flex', gap: '16px', fontSize: '12px', color: '#9ca3af', marginBottom: '8px' },
  tags: { display: 'flex', gap: '6px', flexWrap: 'wrap' as const },
  tag: { padding: '2px 8px', backgroundColor: '#f3f4f6', borderRadius: '4px', fontSize: '11px', color: '#6b7280' },
  empty: { padding: '60px', textAlign: 'center' as const, color: '#9ca3af', backgroundColor: '#f9fafb', borderRadius: '8px' },
}
