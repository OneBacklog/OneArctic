import type { Note, SearchContext } from '#shared/types/notes'

/** Which list a search covers: all notes, the archive or the trash, optionally one label. */
export interface SearchScope {
  context: SearchContext
  labelId?: string
}

const DEFAULT_SCOPE: SearchScope = { context: 'notes' }

export const useSearch = () => {
  const searchQuery = useState<string>('search-query', () => '')
  const searchResults = useState<Note[] | null>('search-results', () => null)
  const searching = useState<boolean>('searching', () => false)
  const searchPage = useState<number>('search-page', () => 1)
  const searchHasMore = useState<boolean>('search-has-more', () => false)
  const searchScope = useState<SearchScope>('search-scope', () => ({ ...DEFAULT_SCOPE }))
  const apiFetch = useNuxtApp().$api

  /** Mirror an updated note into the active search results, if it is one of them. */
  const syncNote = (updated: Note) => {
    if (!searchResults.value?.some((n) => n.id === updated.id)) return
    searchResults.value = searchResults.value.map((n) => (n.id === updated.id ? updated : n))
  }

  /** Fetch one page of results for the current query and scope. */
  const runSearch = async (page: number, append = false) => {
    searching.value = true
    try {
      const { context, labelId } = searchScope.value
      const query: Record<string, string> = {
        q: searchQuery.value,
        context,
        page: String(page),
        limit: String(CONSTRAINTS.PAGINATION_LIMIT),
      }
      if (labelId) query.labelId = labelId
      const data = await apiFetch<{ notes: Note[]; hasMore: boolean; page: number }>('/api/notes/search', { query })
      searchResults.value = append ? [...(searchResults.value || []), ...data.notes] : data.notes
      searchHasMore.value = data.hasMore
      searchPage.value = data.page
    } finally {
      searching.value = false
    }
  }

  const resetResults = () => {
    searchResults.value = null
    searchHasMore.value = false
    searchPage.value = 1
  }

  const performSearch = async (q: string, scope: SearchScope = DEFAULT_SCOPE) => {
    searchQuery.value = q
    searchScope.value = { ...scope }
    if (!q.trim()) {
      resetResults()
      return
    }
    searchPage.value = 1
    await runSearch(1)
  }

  const fetchMore = async () => {
    if (searching.value || !searchHasMore.value) return
    if (!searchQuery.value.trim()) return
    await runSearch(searchPage.value + 1, true)
  }

  const refreshSearch = async () => {
    if (!searchQuery.value.trim()) return
    await runSearch(searchPage.value)
  }

  const clearSearch = () => {
    searchQuery.value = ''
    searching.value = false
    searchScope.value = { ...DEFAULT_SCOPE }
    resetResults()
  }

  return {
    searchQuery: readonly(searchQuery),
    searchResults: readonly(searchResults),
    searching: readonly(searching),
    hasMore: readonly(searchHasMore),
    syncNote,
    performSearch,
    fetchMore,
    refreshSearch,
    clearSearch,
  }
}
