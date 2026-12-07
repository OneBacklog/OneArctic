import { getDb, schema } from '../../../utils/db'
import type { AttachmentRow } from '../../../utils/db'
import { count, eq } from 'drizzle-orm'
import { deleteAttachmentFiles, storeUpload } from '../../../utils/attachmentsSvc'
import { ensureFilesDir } from '../../../utils/filesSvc'
import { syncNoteToIndex } from '../../../utils/notesSvc'
import { realtimeBus } from '../../../utils/realtime'
import { requireNote } from '../../../utils/guards'
import { CONSTRAINTS, MESSAGES } from '#shared/utils/constants'

const MAX_FILES_PER_REQUEST = 20
/** Allowance for multipart boundaries and headers on top of the file itself. */
const MULTIPART_OVERHEAD = 1024 * 1024

/** Reject oversized requests before the body is buffered into memory. */
function assertRequestSize(contentLength: string | undefined) {
  if (!contentLength) {
    throw createError({ statusCode: 411, message: 'Content-Length Header is Required' })
  }
  if (Number(contentLength) > CONSTRAINTS.FILE_MAX_SIZE + MULTIPART_OVERHEAD) {
    throw createError({ statusCode: 413, message: MESSAGES.FILE_TOO_LARGE })
  }
}

export default defineEventHandler(async (event) => {
  const db = getDb()
  const { id: noteId } = await requireNote(event)
  assertRequestSize(getRequestHeader(event, 'content-length'))

  const files = ((await readMultipartFormData(event)) ?? []).flatMap(({ filename, data, type }) =>
    filename && data ? [{ filename, data, type }] : []
  )
  if (files.length === 0) {
    throw createError({ statusCode: 400, message: 'No Files Uploaded' })
  }
  if (files.length > MAX_FILES_PER_REQUEST) {
    throw createError({ statusCode: 400, message: `At Most ${MAX_FILES_PER_REQUEST} Files per Upload` })
  }

  const { existingCount } = db
    .select({ existingCount: count() })
    .from(schema.attachments)
    .where(eq(schema.attachments.noteId, noteId))
    .get() ?? { existingCount: 0 }

  const rows: AttachmentRow[] = []
  try {
    ensureFilesDir(noteId)
    for (const file of files) {
      rows.push(await storeUpload(noteId, file, existingCount + rows.length))
    }
    db.insert(schema.attachments).values(rows).run()
  } catch (error) {
    // Don't leave orphaned files behind when any part of the upload fails
    rows.forEach(deleteAttachmentFiles)
    throw error
  }

  void syncNoteToIndex(noteId)

  realtimeBus.publish({ type: 'attachment.uploaded', data: { resource: 'notes', noteId, attachments: rows } })
  setResponseStatus(event, 201)
  return rows
})
