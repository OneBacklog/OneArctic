import { buildNotesFilter, searchNotes } from '../../utils/searchSvc'
import { getNotesWithMeta } from '../../utils/notesSvc'
import { getDb, schema } from '../../utils/db'
import { eq } from 'drizzle-orm'
import { searchQuerySchema } from '#shared/schemas/notes'
import { getQueryAs } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const { q, context, labelId, limit, page } = getQueryAs(event, searchQuerySchema)
  const offset = (page - 1) * limit

  if (!q.trim()) return { notes: [], page, total: 0, hasMore: false }

  // An unknown label id is ignored rather than rejected
  const label = labelId
    ? await getDb().select().from(schema.labels).where(eq(schema.labels.id, labelId)).get()
    : undefined

  const results = await searchNotes(q, { filter: buildNotesFilter(context, label?.name), limit, offset })
  const notes = await getNotesWithMeta(results.hits.map((h) => h.id as string))
  const total = results.estimatedTotalHits || 0
  return { notes, page, total, hasMore: offset + limit < total }
})
