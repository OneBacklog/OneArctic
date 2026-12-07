import { MeiliSearch, MeiliSearchApiError } from 'meilisearch'
import type { SearchContext } from '#shared/types/notes'
import { requireEnv } from './env'
import { logger } from './logger'

const NOTES_INDEX = 'notes'

let _client: MeiliSearch | null = null

function getMeiliClient(): MeiliSearch {
  if (_client) return _client

  const host = requireEnv('MEILISEARCH_HOST')
  const apiKey = process.env.MEILI_MASTER_KEY
  if (!apiKey) logger.search.warn('MEILI_MASTER_KEY is not set; requests to Meilisearch will be unauthenticated.')

  _client = new MeiliSearch({ host, apiKey: apiKey || '' })
  return _client
}

const notesIndex = () => getMeiliClient().index(NOTES_INDEX)

export async function ensureNotesIndex() {
  const client = getMeiliClient()
  try {
    await client.getIndex(NOTES_INDEX)
  } catch {
    await client.createIndex(NOTES_INDEX, { primaryKey: 'id' })
  }

  const index = notesIndex()
  await index.updateSettings({
    searchableAttributes: ['title', 'content', 'checklistItems', 'attachmentNames'],
    filterableAttributes: ['isArchived', 'isTrashed', 'labels'],
    sortableAttributes: ['updatedAt', 'createdAt'],
    displayedAttributes: ['id', 'title', 'content', 'checklistItems', 'isArchived', 'isTrashed', 'updatedAt'],
  })
  return index
}

export interface NoteSearchDocument {
  id: string
  title: string
  content: string
  labels: string[]
  checklistItems: string[]
  attachmentNames: string[]
  isArchived: boolean
  isTrashed: boolean
  updatedAt: string
  createdAt: string
}

export async function indexNotes(docs: NoteSearchDocument[]) {
  if (docs.length === 0) return
  await notesIndex().addDocuments(docs)
}

export async function removeNotesFromIndex(ids: string[]) {
  if (ids.length === 0) return
  await notesIndex().deleteDocuments(ids)
}

const CONTEXT_FILTERS: Record<SearchContext, string> = {
  notes: 'isArchived = false AND isTrashed = false',
  archive: 'isArchived = true AND isTrashed = false',
  trash: 'isTrashed = true',
}

/** Meilisearch filter for one list, optionally narrowed to a label. */
export function buildNotesFilter(context: SearchContext, labelName?: string): string {
  const filter = CONTEXT_FILTERS[context]
  if (labelName === undefined) return filter
  // Escape the label name to prevent filter injection
  const escapedName = labelName.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  return `${filter} AND labels = "${escapedName}"`
}

export async function searchNotes(query: string, options: {
  filter?: string
  sort?: string[]
  limit?: number
  offset?: number
} = {}) {
  try {
    return await notesIndex().search(query, {
      filter: options.filter,
      sort: options.sort,
      limit: options.limit || 50,
      offset: options.offset || 0,
    })
  } catch (e) {
    if (e instanceof MeiliSearchApiError && e.cause?.code === 'index_not_found') {
      return { hits: [], estimatedTotalHits: 0 }
    }
    throw e
  }
}
