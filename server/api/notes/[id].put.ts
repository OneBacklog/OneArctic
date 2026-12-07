import { getDb, schema } from '../../utils/db'
import { eq } from 'drizzle-orm'
import { assertLabelsExist, replaceNoteLabels } from '../../utils/labelLinksSvc'
import { buildNoteUpdate, getNoteWithMeta, syncChecklistItems, syncNoteToIndex } from '../../utils/notesSvc'
import { noteUpdateSchema } from '#shared/schemas/notes'
import { readBodyAs } from '../../utils/validation'
import { realtimeBus } from '../../utils/realtime'
import { requireNote } from '../../utils/guards'

export default defineEventHandler(async (event) => {
  const db = getDb()
  const { id } = await requireNote(event)
  const input = await readBodyAs(event, noteUpdateSchema)
  const { isArchived, isTrashed, checklistItems } = input
  const labelIds = input.labelIds && assertLabelsExist(db, input.labelIds)

  const labelsChanged = db.transaction((tx) => {
    tx.update(schema.notes).set(buildNoteUpdate(input, new Date().toISOString())).where(eq(schema.notes.id, id)).run()
    if (checklistItems !== undefined) syncChecklistItems(tx, id, checklistItems)
    return labelIds !== undefined && replaceNoteLabels(tx, id, labelIds)
  })

  const result = (await getNoteWithMeta(id))!
  void syncNoteToIndex(id)

  // A note that moved between lists or changed labels may no longer belong in the list a client is showing
  const movedLists = isArchived !== undefined || isTrashed !== undefined || labelsChanged
  realtimeBus.publish({
    type: 'note.updated',
    data: { resource: 'notes', refresh: movedLists ? 'list' : 'note', note: result },
  })
  return result
})
