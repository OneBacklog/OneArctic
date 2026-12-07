<template>
  <div class="flex items-center gap-1">
    <button
      type="button"
      class="toolbar-btn"
      title="Restore"
      aria-label="Restore"
      @click.stop="run(status === 'archived' ? unarchiveNote : restoreNote)"
    >
      <UiIcon name="restore" class="w-5 h-5" />
    </button>
    <button
      v-if="status === 'archived'"
      type="button"
      class="toolbar-btn"
      title="Trash"
      aria-label="Move to Trash"
      @click.stop="run(trashNote)"
    >
      <UiIcon name="trash" class="w-5 h-5" />
    </button>
    <button
      v-else
      type="button"
      class="toolbar-btn text-nord-ember"
      title="Delete Permanently"
      aria-label="Delete Permanently"
      @click.stop="confirmingDelete = true"
    >
      <UiIcon name="trash" class="w-5 h-5" />
    </button>

    <UiConfirmDialog
      v-if="confirmingDelete"
      title="Delete Note Forever?"
      confirm-label="Delete Forever"
      @cancel="confirmingDelete = false"
      @confirm="confirmingDelete = false; run(deleteNote)"
    >
      This note, including its images and attachments, will be permanently deleted and cannot be recovered.
    </UiConfirmDialog>
  </div>
</template>

<script setup lang="ts">
import type { Note, NoteStatus } from '#shared/types/notes'

// Restore/trash/delete buttons for archived and trashed notes (on cards and in the read-only view).
const props = defineProps<{ note: Note; status: NoteStatus }>()
/** Fired as soon as an action starts, so a surrounding modal can close without waiting for it. */
const emit = defineEmits<{ done: [] }>()

const { unarchiveNote, restoreNote, trashNote, deleteNote } = useNoteMutations()
const confirmingDelete = ref(false)

const run = (action: (id: string) => Promise<boolean>) => {
  void action(props.note.id)
  emit('done')
}
</script>
