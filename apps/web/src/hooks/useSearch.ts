import { useState, useCallback, useRef, useEffect } from 'react'

// ==================== Types ====================

export interface SearchResultItem {
  id: string
  type: 'conversation' | 'message' | 'memory' | 'project'
  title: string
  snippet: string
  relevance: number
  metadata?: Record<string, unknown>
}

export interface SearchResponse {
  query: string
  conversations: SearchResultItem[]
  messages: SearchResultItem[]
  memories: SearchResultItem[]
}

export interface UseSearchOptions {
  debounceMs?: number
  limit?: number
  cacheSize?: number
}

export interface UseSearchReturn {
  query: string
  setQuery: (q: string) => void
  results: SearchResponse | null
  isSearching: boolean
  error: string | null
  clearResults: () => void
}

// ==================== Cache ====================

class SearchCache {
  private cache = new Map<string, { data: SearchResponse; timestamp: number }>()
  private maxSize: number

  constructor(maxSize = 50) {
    this.maxSize = maxSize
  }

  get(key: string): SearchResponse | null {
    const entry = this.cache.get(key)
    if (!entry) return null

    // Cache entries expire after 5 minutes
    if (Date.now() - entry.timestamp > 5 * 60 * 1000) {
      this.cache.delete(key)
      return null
    }

    return entry.data
  }

  set(key: string, data: SearchResponse): void {
    // Evict oldest entries if cache is full
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value
      if (oldestKey) this.cache.delete(oldestKey)
    }

    this.cache.set(key, { data, timestamp: Date.now() })
  }

  clear(): void {
    this.cache.clear()
  }
}

// ==================== Hook ====================

const searchCache = new SearchCache()

export function useSearch(options: UseSearchOptions = {}): UseSearchReturn {
  const { debounceMs = 300, limit = 10 } = options
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResponse | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const performSearch = useCallback(
    async (searchQuery: string) => {
      if (!searchQuery.trim()) {
        setResults(null)
        setIsSearching(false)
        return
      }

      // Check cache first
      const cacheKey = `${searchQuery}:${limit}`
      const cached = searchCache.get(cacheKey)
      if (cached) {
        setResults(cached)
        setIsSearching(false)
        return
      }

      // Cancel previous request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }

      const controller = new AbortController()
      abortControllerRef.current = controller

      setIsSearching(true)
      setError(null)

      try {
        const params = new URLSearchParams({
          q: searchQuery,
          type: 'all',
          limit: String(limit),
        })

        const response = await fetch(`/api/search?${params}`, {
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error(`Search failed: ${response.status}`)
        }

        const data = await response.json()

        // Normalize response
        const searchResponse: SearchResponse = {
          query: data.query || searchQuery,
          conversations: (data.conversations || []).map((item: Record<string, unknown>) => ({
            ...item,
            type: 'conversation' as const,
            title: (item.title as string) || (item.snippet as string)?.slice(0, 50) || 'Untitled',
          })),
          messages: (data.messages || []).map((item: Record<string, unknown>) => ({
            ...item,
            type: 'message' as const,
            title: (item.snippet as string)?.slice(0, 50) || (item.content as string)?.slice(0, 50) || 'Message',
          })),
          memories: (data.memories || []).map((item: Record<string, unknown>) => ({
            ...item,
            type: 'memory' as const,
            title: `[${item.type}] ${(item.content as string)?.slice(0, 40) || ''}`,
          })),
        }

        searchCache.set(cacheKey, searchResponse)
        setResults(searchResponse)
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return
        setError(err instanceof Error ? err.message : 'Search failed')
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false)
        }
      }
    },
    [limit],
  )

  // Debounced search effect
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
    }

    if (!query.trim()) {
      setResults(null)
      setIsSearching(false)
      return
    }

    setIsSearching(true)

    debounceTimerRef.current = setTimeout(() => {
      performSearch(query)
    }, debounceMs)

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }
    }
  }, [query, debounceMs, performSearch])

  const clearResults = useCallback(() => {
    setResults(null)
    setQuery('')
    setError(null)
  }, [])

  return {
    query,
    setQuery,
    results,
    isSearching,
    error,
    clearResults,
  }
}
