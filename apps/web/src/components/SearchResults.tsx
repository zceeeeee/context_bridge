import { useState } from 'react'
import type { SearchResultItem, SearchResponse } from '../hooks/useSearch'

type TabType = 'all' | 'conversations' | 'messages' | 'memories'

interface SearchResultsProps {
  results: SearchResponse
  isSearching: boolean
  onItemClick?: (type: string, id: string) => void
}

export default function SearchResults({ results, isSearching, onItemClick }: SearchResultsProps) {
  const [activeTab, setActiveTab] = useState<TabType>('all')
  const [platformFilter, setPlatformFilter] = useState<string>('all')

  const tabs: { key: TabType; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: results.conversations.length + results.messages.length + results.memories.length },
    { key: 'conversations', label: 'Conversations', count: results.conversations.length },
    { key: 'messages', label: 'Messages', count: results.messages.length },
    { key: 'memories', label: 'Memories', count: results.memories.length },
  ]

  const filteredConversations =
    platformFilter === 'all'
      ? results.conversations
      : results.conversations.filter(
          (c) => (c.metadata?.platform as string) === platformFilter,
        )

  const allItems: (SearchResultItem & { displayType: string })[] = []

  if (activeTab === 'all' || activeTab === 'conversations') {
    allItems.push(
      ...filteredConversations.map((item) => ({ ...item, displayType: 'Conversation' })),
    )
  }
  if (activeTab === 'all' || activeTab === 'messages') {
    allItems.push(...results.messages.map((item) => ({ ...item, displayType: 'Message' })))
  }
  if (activeTab === 'all' || activeTab === 'memories') {
    allItems.push(...results.memories.map((item) => ({ ...item, displayType: 'Memory' })))
  }

  // Sort by relevance
  allItems.sort((a, b) => b.relevance - a.relevance)

  return (
    <div style={styles.container}>
      {/* Tabs */}
      <div style={styles.tabs}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            style={{
              ...styles.tab,
              ...(activeTab === tab.key ? styles.tabActive : {}),
            }}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
            <span style={styles.tabCount}>{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Filters */}
      {(activeTab === 'all' || activeTab === 'conversations') && (
        <div style={styles.filters}>
          <span style={styles.filterLabel}>Platform:</span>
          {['all', 'chatgpt', 'claude', 'gemini', 'codex'].map((p) => (
            <button
              key={p}
              style={{
                ...styles.filterBtn,
                ...(platformFilter === p ? styles.filterBtnActive : {}),
              }}
              onClick={() => setPlatformFilter(p)}
            >
              {p === 'all' ? 'All' : p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>
      )}

      {/* Results */}
      {isSearching && <div style={styles.loading}>Searching...</div>}

      {!isSearching && allItems.length === 0 && (
        <div style={styles.empty}>No results found</div>
      )}

      {!isSearching && allItems.length > 0 && (
        <div style={styles.resultsList}>
          {allItems.map((item) => (
            <button
              key={`${item.type}-${item.id}`}
              style={styles.resultCard}
              onClick={() => onItemClick?.(item.type, item.id)}
            >
              <div style={styles.resultHeader}>
                <span
                  style={{
                    ...styles.typeBadge,
                    ...getTypeBadgeStyle(item.type),
                  }}
                >
                  {item.displayType}
                </span>
                {(item.metadata?.platform as string) && (
                  <span style={styles.platformBadge}>
                    {item.metadata?.platform as string}
                  </span>
                )}
                <span style={styles.relevance}>
                  {Math.round(item.relevance * 100)}%
                </span>
              </div>
              <div style={styles.resultTitle}>{item.title}</div>
              {item.snippet && (
                <div
                  style={styles.resultSnippet}
                  dangerouslySetInnerHTML={{ __html: highlightMatch(item.snippet) }}
                />
              )}
              {item.metadata?.confidence !== undefined && (
                <div style={styles.confidence}>
                  Confidence: {Math.round((item.metadata.confidence as number) * 100)}%
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ==================== Helpers ====================

function highlightMatch(text: string): string {
  // FTS5 returns snippets with <mark> tags already
  // Just style them
  return text.replace(
    /<mark>/g,
    '<mark style="background-color: #fef08a; padding: 1px 2px; border-radius: 2px;">',
  )
}

function getTypeBadgeStyle(type: string): React.CSSProperties {
  const colors: Record<string, { bg: string; color: string }> = {
    conversation: { bg: '#dbeafe', color: '#1d4ed8' },
    message: { bg: '#d1fae5', color: '#059669' },
    memory: { bg: '#fae8ff', color: '#a855f7' },
    project: { bg: '#fef3c7', color: '#d97706' },
  }
  const c = colors[type] ?? { bg: '#f3f4f6', color: '#374151' }
  return { backgroundColor: c.bg, color: c.color }
}

// ==================== Styles ====================

const styles: Record<string, React.CSSProperties> = {
  container: {
    width: '100%',
  },
  tabs: {
    display: 'flex',
    gap: '4px',
    marginBottom: '16px',
    borderBottom: '1px solid #e5e7eb',
    paddingBottom: '0',
  },
  tab: {
    padding: '8px 16px',
    fontSize: '14px',
    fontWeight: 500,
    color: '#6b7280',
    backgroundColor: 'transparent',
    border: 'none',
    borderBottom: '2px solid transparent',
    cursor: 'pointer',
    transition: 'all 0.15s',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  tabActive: {
    color: '#1d4ed8',
    borderBottomColor: '#1d4ed8',
  },
  tabCount: {
    fontSize: '11px',
    padding: '1px 6px',
    backgroundColor: '#f3f4f6',
    borderRadius: '10px',
    color: '#6b7280',
  },
  filters: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '16px',
  },
  filterLabel: {
    fontSize: '13px',
    color: '#6b7280',
  },
  filterBtn: {
    padding: '4px 10px',
    fontSize: '12px',
    color: '#6b7280',
    backgroundColor: '#fff',
    border: '1px solid #d1d5db',
    borderRadius: '16px',
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  filterBtnActive: {
    color: '#1d4ed8',
    backgroundColor: '#eff6ff',
    borderColor: '#93c5fd',
  },
  loading: {
    padding: '32px',
    textAlign: 'center' as const,
    color: '#9ca3af',
    fontSize: '14px',
  },
  empty: {
    padding: '32px',
    textAlign: 'center' as const,
    color: '#9ca3af',
    fontSize: '14px',
  },
  resultsList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '8px',
  },
  resultCard: {
    display: 'block',
    width: '100%',
    padding: '12px 16px',
    backgroundColor: '#fff',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    cursor: 'pointer',
    textAlign: 'left' as const,
    transition: 'all 0.15s',
  },
  resultHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '4px',
  },
  typeBadge: {
    fontSize: '11px',
    fontWeight: 600,
    padding: '2px 8px',
    borderRadius: '10px',
  },
  platformBadge: {
    fontSize: '11px',
    color: '#6b7280',
    backgroundColor: '#f3f4f6',
    padding: '2px 8px',
    borderRadius: '10px',
  },
  relevance: {
    marginLeft: 'auto',
    fontSize: '11px',
    color: '#9ca3af',
  },
  resultTitle: {
    fontSize: '14px',
    fontWeight: 500,
    color: '#111827',
    marginBottom: '4px',
  },
  resultSnippet: {
    fontSize: '13px',
    color: '#6b7280',
    lineHeight: 1.5,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical' as const,
  },
  confidence: {
    marginTop: '4px',
    fontSize: '12px',
    color: '#9ca3af',
  },
}
