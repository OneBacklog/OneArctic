import type { Note } from '#shared/types/notes'

/** The parts of a note (or an unsaved draft) that can be copied as text. */
export type CopyableNote = Pick<Note, 'type' | 'content' | 'checklistItems'>

export const useClipboard = () => {
  const { show: showSnackbar } = useSnackbar()

  const getCopyableNoteText = (note?: CopyableNote) => {
    if (!note) return null

    if (note.type === 'text') {
      return note.content.trim() ? note.content : null
    }

    const checklistLines = note.checklistItems
      .filter((item) => item.text.trim() !== '')
      .map((item) => `- ${item.text}`)

    return checklistLines.length > 0 ? checklistLines.join('\n') : null
  }

  const copyText = async (text: string) => {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard API Unavailable')
      }

      await navigator.clipboard.writeText(text)
      showSnackbar('Content Copied to Clipboard')
      return true
    } catch {
      showSnackbar('Failed to Copy Content', 'error')
      return false
    }
  }

  const canCopyNote = (note?: CopyableNote) =>
    getCopyableNoteText(note) !== null

  const copyNoteContent = async (note?: CopyableNote) => {
    const text = getCopyableNoteText(note)
    if (!text) return false
    return copyText(text)
  }

  return { copyText, canCopyNote, copyNoteContent }
}
