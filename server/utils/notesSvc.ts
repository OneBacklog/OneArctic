import { and, asc, eq, inArray, ne } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import type { ChecklistItemInput, NoteUpdateInput } from '#shared/schemas/notes'
import type { Note } from '#shared/types/notes'
import { getDb, schema, type DbExecutor } from './db'
import { deleteNoteDir } from './filesSvc'
import { logger } from './logger'
import { indexNotes, removeNotesFromIndex, type NoteSearchDocument } from './searchSvc'

/** Load notes with their labels, checklist items and attachments, preserving the order of `noteIds`. */
export async function getNotesWithMeta(noteIds: string[]): Promise<Note[]> {
  if (noteIds.length === 0) return []
  const db = getDb()

  const [rows, labelLinks, items, files] = await Promise.all([
    db.select().from(schema.notes).where(inArray(schema.notes.id, noteIds)).all(),
    db
      .select({ noteId: schema.noteLabels.noteId, label: schema.labels })
      .from(schema.noteLabels)
      .innerJoin(schema.labels, eq(schema.noteLabels.labelId, schema.labels.id))
      .where(inArray(schema.noteLabels.noteId, noteIds))
      .orderBy(asc(schema.labels.position))
      .all(),
    db
      .select()
      .from(schema.checklistItems)
      .where(inArray(schema.checklistItems.noteId, noteIds))
      .orderBy(asc(schema.checklistItems.position))
      .all(),
    db
      .select()
      .from(schema.attachments)
      .where(inArray(schema.attachments.noteId, noteIds))
      .orderBy(asc(schema.attachments.position), asc(schema.attachments.createdAt))
      .all(),
  ])

  const byId = new Map<string, Note>(
    rows.map((note) => [note.id, { ...note, labels: [], checklistItems: [], attachments: [] }])
  )
  for (const { noteId, label } of labelLinks) byId.get(noteId)?.labels.push(label)
  for (const item of items) byId.get(item.noteId)?.checklistItems.push(item)
  for (const file of files) byId.get(file.noteId)?.attachments.push(file)

  return noteIds.flatMap((id) => byId.get(id) ?? [])
}

export async function getNoteWithMeta(noteId: string): Promise<Note | undefined> {
  const [note] = await getNotesWithMeta([noteId])
  return note
}

/** Column changes for a note update. Archiving and trashing are mutually exclusive. */
export function buildNoteUpdate(
  { title, content, type, isArchived, isTrashed }: NoteUpdateInput,
  now: string,
): Partial<typeof schema.notes.$inferInsert> {
  const update: Partial<typeof schema.notes.$inferInsert> = { updatedAt: now }
  if (title !== undefined) update.title = title
  if (content !== undefined) update.content = content
  if (type !== undefined) update.type = type
  if (isArchived !== undefined) {
    update.isArchived = isArchived
    if (isArchived) update.isTrashed = false
  }
  if (isTrashed !== undefined) {
    update.isTrashed = isTrashed
    update.trashedAt = isTrashed ? now : null
    if (isTrashed) update.isArchived = false
  }
  return update
}

/** Make a note's checklist match `items`: update the rows it already has, insert new ones, delete the rest. */
export function syncChecklistItems(db: DbExecutor, noteId: string, items: ChecklistItemInput[]): void {
  const ownIds = new Set(
    db.select({ id: schema.checklistItems.id })
      .from(schema.checklistItems)
      .where(eq(schema.checklistItems.noteId, noteId))
      .all()
      .map((i) => i.id)
  )
  // New items keep their client-generated id so later saves can update them,
  // unless that id already belongs to another note.
  const foreignIds = new Set(
    db.select({ id: schema.checklistItems.id })
      .from(schema.checklistItems)
      .where(and(
        inArray(schema.checklistItems.id, items.flatMap((i) => (i.id && !ownIds.has(i.id) ? [i.id] : []))),
        ne(schema.checklistItems.noteId, noteId),
      ))
      .all()
      .map((i) => i.id)
  )

  const keptIds = items.flatMap((i) => (i.id && ownIds.has(i.id) ? [i.id] : []))
  const toDelete = [...ownIds].filter((existingId) => !keptIds.includes(existingId))
  if (toDelete.length > 0) {
    db.delete(schema.checklistItems).where(inArray(schema.checklistItems.id, toDelete)).run()
  }

  const usedIds = new Set<string>()
  items.forEach((item, position) => {
    if (item.id && ownIds.has(item.id) && !usedIds.has(item.id)) {
      usedIds.add(item.id)
      db.update(schema.checklistItems)
        .set({ text: item.text, isChecked: item.isChecked, position })
        .where(eq(schema.checklistItems.id, item.id))
        .run()
      return
    }
    const newId = item.id && !foreignIds.has(item.id) && !usedIds.has(item.id) ? item.id : nanoid()
    usedIds.add(newId)
    db.insert(schema.checklistItems)
      .values({ id: newId, noteId, text: item.text, isChecked: item.isChecked, position })
      .run()
  })
}

/** Remove the files and search documents of notes whose rows have already been deleted. */
export function cleanUpDeletedNotes(noteIds: string[]): void {
  for (const id of noteIds) deleteNoteDir(id)
  removeNotesFromIndex(noteIds).catch((e) => logger.search.warn('Failed to remove notes from index:', e?.message))
}

function toSearchDocument(note: Note): NoteSearchDocument {
  return {
    id: note.id,
    title: note.title,
    content: note.content,
    labels: note.labels.map((l) => l.name),
    checklistItems: note.checklistItems.map((i) => i.text),
    attachmentNames: note.attachments.filter((a) => !a.thumbnailPath).map((a) => a.filename),
    isArchived: note.isArchived,
    isTrashed: note.isTrashed,
    updatedAt: note.updatedAt,
    createdAt: note.createdAt,
  }
}

/**
 * Push the current state of a note to the search index (trashed notes stay indexed so
 * the trash can be searched). Never throws: search is best-effort and must not fail the request.
 */
export async function syncNoteToIndex(noteId: string): Promise<void> {
  try {
    const note = await getNoteWithMeta(noteId)
    if (note) await indexNotes([toSearchDocument(note)])
    else await removeNotesFromIndex([noteId])
  } catch (e) {
    logger.search.warn(`Failed to sync note ${noteId}:`, e instanceof Error ? e.message : e)
  }
}

const REINDEX_BATCH_SIZE = 200

/** Re-send every note to the search index. */
export async function reindexAllNotes(): Promise<number> {
  const ids = getDb().select({ id: schema.notes.id }).from(schema.notes).all().map((n) => n.id)
  for (let i = 0; i < ids.length; i += REINDEX_BATCH_SIZE) {
    const notes = await getNotesWithMeta(ids.slice(i, i + REINDEX_BATCH_SIZE))
    await indexNotes(notes.map(toSearchDocument))
  }
  return ids.length
}
