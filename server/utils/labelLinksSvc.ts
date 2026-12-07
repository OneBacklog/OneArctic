import { eq, inArray } from 'drizzle-orm'
import { schema, type DbExecutor } from './db'

/** Throw 400 unless every id refers to an existing label. Returns the de-duplicated ids. */
export function assertLabelsExist(db: DbExecutor, labelIds: string[]): string[] {
  const unique = [...new Set(labelIds)]
  if (unique.length === 0) return unique
  const found = db
    .select({ id: schema.labels.id })
    .from(schema.labels)
    .where(inArray(schema.labels.id, unique))
    .all()
  if (found.length !== unique.length) {
    throw createError({ statusCode: 400, message: 'Unknown Label' })
  }
  return unique
}

export function linkLabelsToNote(db: DbExecutor, noteId: string, labelIds: string[]) {
  if (labelIds.length === 0) return
  db.insert(schema.noteLabels).values(labelIds.map((labelId) => ({ noteId, labelId }))).run()
}

/** Replace a note's labels. Returns whether the set of labels actually changed. */
export function replaceNoteLabels(db: DbExecutor, noteId: string, labelIds: string[]): boolean {
  const current = db
    .select({ labelId: schema.noteLabels.labelId })
    .from(schema.noteLabels)
    .where(eq(schema.noteLabels.noteId, noteId))
    .all()
    .map((link) => link.labelId)

  db.delete(schema.noteLabels).where(eq(schema.noteLabels.noteId, noteId)).run()
  linkLabelsToNote(db, noteId, labelIds)

  return current.length !== labelIds.length || current.some((labelId) => !labelIds.includes(labelId))
}
