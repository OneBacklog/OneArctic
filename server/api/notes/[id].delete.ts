import { getDb, schema } from '../../utils/db'
import { eq } from 'drizzle-orm'
import { cleanUpDeletedNotes } from '../../utils/notesSvc'
import { realtimeBus } from '../../utils/realtime'
import { requireNote } from '../../utils/guards'

export default defineEventHandler(async (event) => {
  const { id } = await requireNote(event)

  // Remove the rows first so a failure never leaves a note pointing at deleted files
  getDb().delete(schema.notes).where(eq(schema.notes.id, id)).run()
  cleanUpDeletedNotes([id])

  realtimeBus.publish({ type: 'note.deleted', data: { resource: 'notes', noteId: id } })
  return sendNoContent(event)
})
