import { useApi } from '../hooks/useApi'

interface HealthData { status: string; version: string; timestamp: string }

export default function Settings() {
  const { data: health, refetch } = useApi<HealthData>('/health')

  return (
    <div style={styles.page}>
      <h2 style={styles.title}>Settings</h2>

      {/* Server Status */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>Server</h3>
        <div style={styles.card}>
          <div style={styles.row}>
            <span style={styles.label}>Status</span>
            <span style={{ ...styles.value, color: health?.status === 'ok' ? '#10b981' : '#ef4444' }}>
              {health?.status === 'ok' ? '● Connected' : '● Disconnected'}
            </span>
          </div>
          <div style={styles.row}>
            <span style={styles.label}>URL</span>
            <span style={styles.value}>http://localhost:3000</span>
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Version</span>
            <span style={styles.value}>{health?.version || '-'}</span>
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Last Check</span>
            <span style={styles.value}>{health?.timestamp ? new Date(health.timestamp).toLocaleString() : '-'}</span>
          </div>
          <button style={styles.btn} onClick={refetch}>Refresh</button>
        </div>
      </div>

      {/* Browser Extension */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>Browser Extension</h3>
        <div style={styles.card}>
          <p style={styles.info}>
            Install the Context Bridge browser extension to automatically capture conversations from ChatGPT, Claude, Gemini, and Codex.
          </p>
          <div style={styles.steps}>
            <div style={styles.step}>1. Open Chrome → chrome://extensions/</div>
            <div style={styles.step}>2. Enable "Developer mode"</div>
            <div style={styles.step}>3. Click "Load unpacked"</div>
            <div style={styles.step}>4. Select the apps/extension directory</div>
          </div>
        </div>
      </div>

      {/* MCP Configuration */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>MCP Configuration</h3>
        <div style={styles.card}>
          <p style={styles.info}>
            Add this to your Claude Code MCP configuration:
          </p>
          <pre style={styles.code}>{JSON.stringify({
            mcpServers: {
              "context-bridge": {
                command: "node",
                args: ["D:\\项目\\context_bridge\\apps\\mcp-server\\dist\\index.js"]
              }
            }
          }, null, 2)}</pre>
        </div>
      </div>

      {/* Environment */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>Environment</h3>
        <div style={styles.card}>
          <div style={styles.row}>
            <span style={styles.label}>LLM Provider</span>
            <span style={styles.value}>{import.meta.env.VITE_LLM_PROVIDER || 'Not configured'}</span>
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Log Level</span>
            <span style={styles.value}>{import.meta.env.VITE_LOG_LEVEL || 'info'}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: { maxWidth: '700px' },
  title: { fontSize: '24px', fontWeight: 700, color: '#1a1a2e', marginBottom: '24px' },
  section: { marginBottom: '28px' },
  sectionTitle: { fontSize: '16px', fontWeight: 600, color: '#1f2937', marginBottom: '12px' },
  card: { padding: '20px', backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px' },
  row: { display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f3f4f6' },
  label: { fontSize: '14px', color: '#6b7280' },
  value: { fontSize: '14px', fontWeight: 500, color: '#1f2937' },
  btn: { marginTop: '12px', padding: '8px 16px', backgroundColor: '#3b82f6', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' },
  info: { fontSize: '14px', color: '#6b7280', marginBottom: '12px' },
  steps: { display: 'flex', flexDirection: 'column' as const, gap: '6px' },
  step: { fontSize: '13px', color: '#374151', padding: '4px 0' },
  code: { padding: '12px', backgroundColor: '#f9fafb', borderRadius: '6px', fontSize: '12px', overflow: 'auto', fontFamily: 'monospace' },
}
