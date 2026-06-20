import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSearch } from '../hooks/useSearch'

interface SearchBarProps {
  onSearch?: (query: string) => void
}

export default function SearchBar({ onSearch }: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const { query, setQuery, results, isSearching } = useSearch({ debounceMs: 200 })
  const [isOpen, setIsOpen] = useState(false)

  // Ctrl+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        setIsOpen(true)
      }
      if (e.key === 'Escape') {
        setIsOpen(false)
        inputRef.current?.blur()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (query.trim()) {
      onSearch?.(query)
      navigate(`/search?q=${encodeURIComponent(query)}`)
      setIsOpen(false)
    }
  }

  const handleResultClick = (type: string, id: string) => {
    setIsOpen(false)
    if (type === 'conversation') {
      navigate(`/conversations/${id}`)
    } else if (type === 'project') {
      navigate(`/projects/${id}`)
    } else if (type === 'memory') {
      navigate('/memory')
    }
  }

  const hasResults =
    results &&
    (results.conversations.length > 0 ||
      results.messages.length > 0 ||
      results.memories.length > 0)

  return (
    <div style={styles.container}>
      <form onSubmit={handleSubmit} style={styles.form}>
        <div style={styles.inputWrapper}>
          <svg
            style={styles.searchIcon}
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setIsOpen(true)
            }}
            onFocus={() => setIsOpen(true)}
            placeholder="Search conversations, memories..."
            style={styles.input}
          />
          <kbd style={styles.kbd}>Ctrl+K</kbd>
        </div>
      </form>

      {/* Dropdown results */}
      {isOpen && query.trim() && (
        <div style={styles.dropdown}>
          {isSearching && (
            <div style={styles.loading}>Searching...</div>
          )}

          {!isSearching && !hasResults && (
            <div style={styles.empty}>No results found</div>
          )}

          {!isSearching && hasResults && (
            <>
              {results!.conversations.length > 0 && (
                <div style={styles.section}>
                  <div style={styles.sectionTitle}>Conversations</div>
                  {results!.conversations.slice(0, 5).map((item) => (
                    <button
                      key={item.id}
                      style={styles.resultItem}
                      onClick={() => handleResultClick('conversation', item.id)}
                    >
                      <div style={styles.resultTitle}>{item.title}</div>
                      <div style={styles.resultSnippet}>{item.snippet}</div>
                    </button>
                  ))}
                </div>
              )}

              {results!.messages.length > 0 && (
                <div style={styles.section}>
                  <div style={styles.sectionTitle}>Messages</div>
                  {results!.messages.slice(0, 3).map((item) => (
                    <button
                      key={item.id}
                      style={styles.resultItem}
                      onClick={() => handleResultClick('message', item.id)}
                    >
                      <div style={styles.resultSnippet}>{item.snippet || item.title}</div>
                    </button>
                  ))}
                </div>
              )}

              {results!.memories.length > 0 && (
                <div style={styles.section}>
                  <div style={styles.sectionTitle}>Memories</div>
                  {results!.memories.slice(0, 3).map((item) => (
                    <button
                      key={item.id}
                      style={styles.resultItem}
                      onClick={() => handleResultClick('memory', item.id)}
                    >
                      <div style={styles.resultTitle}>{item.title}</div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

// ==================== Styles ====================

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'relative',
    width: '100%',
    maxWidth: '600px',
  },
  form: {
    width: '100%',
  },
  inputWrapper: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#fff',
    border: '1px solid #d0d0d0',
    borderRadius: '8px',
    padding: '8px 12px',
    transition: 'border-color 0.2s',
  },
  searchIcon: {
    color: '#999',
    marginRight: '8px',
    flexShrink: 0,
  },
  input: {
    flex: 1,
    border: 'none',
    outline: 'none',
    fontSize: '14px',
    color: '#333',
    backgroundColor: 'transparent',
  },
  kbd: {
    padding: '2px 6px',
    fontSize: '11px',
    color: '#999',
    backgroundColor: '#f0f0f0',
    border: '1px solid #d0d0d0',
    borderRadius: '4px',
    marginLeft: '8px',
  },
  dropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: '4px',
    backgroundColor: '#fff',
    border: '1px solid #d0d0d0',
    borderRadius: '8px',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
    maxHeight: '400px',
    overflowY: 'auto',
    zIndex: 1000,
  },
  loading: {
    padding: '16px',
    textAlign: 'center' as const,
    color: '#999',
    fontSize: '14px',
  },
  empty: {
    padding: '16px',
    textAlign: 'center' as const,
    color: '#999',
    fontSize: '14px',
  },
  section: {
    borderBottom: '1px solid #f0f0f0',
  },
  sectionTitle: {
    padding: '8px 12px 4px',
    fontSize: '11px',
    fontWeight: 600,
    color: '#999',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
  },
  resultItem: {
    display: 'block',
    width: '100%',
    padding: '8px 12px',
    border: 'none',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    textAlign: 'left' as const,
    transition: 'background-color 0.15s',
  },
  resultTitle: {
    fontSize: '14px',
    fontWeight: 500,
    color: '#333',
    marginBottom: '2px',
  },
  resultSnippet: {
    fontSize: '12px',
    color: '#666',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  },
}
