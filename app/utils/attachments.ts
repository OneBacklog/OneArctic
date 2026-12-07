import type { Attachment } from '#shared/types/notes'
import { toRef, computed } from 'vue'
import type { MaybeRefOrGetter } from 'vue'

const isImageAttachment = (att: Attachment) => isDisplayableImage(att.mimeType || '', att.filename || '')

export function splitAttachments(source: MaybeRefOrGetter<Attachment[]>) {
  const att = toRef(source)
  return {
    images: computed(() => att.value.filter((a) => isImageAttachment(a))),
    files: computed(() => att.value.filter((a) => !isImageAttachment(a))),
  }
}

/** URL of an attachment's file: the original, its thumbnail, or a forced download. */
export function fileUrl(id: string, variant?: 'thumb' | 'download'): string {
  const query = variant === 'thumb' ? '?thumb=true' : variant === 'download' ? '?download=1' : ''
  return `/api/files/${id}${query}`
}
