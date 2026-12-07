import { getDb, schema } from '../../utils/db'
import { eq } from 'drizzle-orm'
import { cleanUpDeletedNotes } from '../../utils/notesSvc'
import { realtimeBus } from '../../utils/realtime'

/** Permanently delete every trashed note, not just the ones loaded in the client. */
export default defineEventHandler(async (event) => {
  const db = getDb()
  const noteIds = db.transaction((tx) => {
    const ids = tx
      .select({ id: schema.notes.id })
      .from(schema.notes)
      .where(eq(schema.notes.isTrashed, true))
      .all()
      .map((n) => n.id)
    tx.delete(schema.notes).where(eq(schema.notes.isTrashed, true)).run()
    return ids
  })

  if (noteIds.length > 0) {
    cleanUpDeletedNotes(noteIds)
    realtimeBus.publish({ type: 'note.trash-emptied', data: { resource: 'notes', noteIds } })
  }

  return sendNoContent(event)
})
