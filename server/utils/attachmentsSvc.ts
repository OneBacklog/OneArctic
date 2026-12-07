import { nanoid } from 'nanoid'
import sharp from 'sharp'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { CONSTRAINTS, MESSAGES } from '#shared/utils/constants'
import { isImageMime } from '#shared/utils/files'
import type { AttachmentRow } from './db'
import { deleteFile, getAbsolutePath } from './filesSvc'
import { resolveUploadType } from './fileTypes'
import { toSafeFilename } from './sanitize'

const THUMBNAIL_SIZE = 400
const THUMBNAIL_QUALITY = 75

export interface UploadedFile {
  filename: string
  data: Buffer
  /** MIME type declared by the client */
  type?: string
}

/** Write a WebP thumbnail next to the original. Resolves to its storage path, or null if the image can't be read. */
async function createThumbnail(data: Buffer, noteId: string, attId: string): Promise<string | null> {
  const thumbnailPath = join(noteId, `${attId}_thumb.webp`)
  try {
    await sharp(data)
      .resize(THUMBNAIL_SIZE, THUMBNAIL_SIZE, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: THUMBNAIL_QUALITY })
      .toFile(getAbsolutePath(thumbnailPath))
    return thumbnailPath
  } catch {
    return null
  }
}

/**
 * Validate an uploaded file and write it (plus a thumbnail for images) into the note's directory.
 * Returns the attachment row to insert; nothing is written to the database here.
 */
export async function storeUpload(noteId: string, file: UploadedFile, position: number): Promise<AttachmentRow> {
  if (file.data.length > CONSTRAINTS.FILE_MAX_SIZE) {
    throw createError({ statusCode: 413, message: MESSAGES.FILE_TOO_LARGE })
  }

  let filename = toSafeFilename(file.filename)
  const { mimeType, ext } = resolveUploadType(file.data, file.type, filename)
  if (ext) {
    const withExt = `${filename.replace(/\.[^.]+$/, '')}${ext}`
    if (withExt.length <= CONSTRAINTS.FILENAME_MAX_LENGTH) filename = withExt
  }

  const id = nanoid()
  const storagePath = join(noteId, `${id}${ext}`)
  await writeFile(getAbsolutePath(storagePath), file.data)

  return {
    id,
    noteId,
    filename,
    storagePath,
    mimeType,
    size: file.data.length,
    thumbnailPath: isImageMime(mimeType) ? await createThumbnail(file.data, noteId, id) : null,
    position,
    createdAt: new Date().toISOString(),
  }
}

/** Remove an attachment's file and thumbnail from disk. */
export function deleteAttachmentFiles(attachment: Pick<AttachmentRow, 'storagePath' | 'thumbnailPath'>): void {
  deleteFile(attachment.storagePath)
  if (attachment.thumbnailPath) deleteFile(attachment.thumbnailPath)
}
