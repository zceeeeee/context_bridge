import { useSearchParams, useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import SearchBar from '../components/SearchBar'
import SearchResults from '../components/SearchResults'
import { useSearch } from '../hooks/useSearch'

export default function SearchPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const initialQuery = searchParams.get('q') || ''
  const { query, setQuery, results, isSearching, error } = useSearch({ debounceMs: 300 })

  // Set initial query from URL
  useEffect(() => {
    if (initialQuery && !query) {
      setQuery(initialQuery)
    }
  }, [initialQuery])

  const handleItemClick = (type: string, id: string) => {
    if (type === 'conversation') {
      navigate(`/conversations/${id}`)
    } else if (type === 'project') {
      navigate(`/projects/${id}`)
    } else if (type === 'memory') {
      navigate('/memory')
    }
  }

  return (
    <div style={styles.page}>
      <h2 style={styles.title}>Search</h2>
      <p style={styles.subtitle}>
        Search across your conversations, messages, and memories.
      </p>

      <div style={styles.searchContainer}>
        <SearchBar />
      </div>

      {error && <div style={styles.error}>{error}</div>}

      {results && (
        <div style={styles.results}>
          <div style={styles.queryInfo}>
            {isSearching ? (
              'Searching...'
            ) : (
              <>
                Results for <strong>"{results.query}"</strong>
              </>
            )}
          </div>
          <SearchResults
            results={results}
            isSearching={isSearching}
            onItemClick={handleItemClick}
          />
        </div>
      )}

      {!results && !isSearching && (
        <div style={styles.placeholder}>
          <div style={styles.placeholderIcon}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
          </div>
          <p style={styles.placeholderText}>
            Type a query or press <kbd style={styles.kbd}>Ctrl+K</kbd> to search
          </p>
        </div>
      )}
    </div>
  )
}

// ==================== Styles ====================

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: '900px',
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
  searchContainer: {
    marginBottom: '24px',
  },
  error: {
    padding: '12px 16px',
    backgroundColor: '#fef2f2',
    color: '#dc2626',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '16px',
  },
  results: {
    marginTop: '16px',
  },
  queryInfo: {
    fontSize: '13px',
    color: '#6b7280',
    marginBottom: '16px',
  },
  placeholder: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    padding: '64px 0',
    color: '#9ca3af',
  },
  placeholderIcon: {
    marginBottom: '16px',
  },
  placeholderText: {
    fontSize: '14px',
  },
  kbd: {
    padding: '2px 6px',
    fontSize: '12px',
    backgroundColor: '#f3f4f6',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    fontFamily: 'monospace',
  },
}
