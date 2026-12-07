<template>
  <button
    v-if="canCopyNote(source)"
    type="button"
    class="toolbar-btn"
    title="Copy to Clipboard"
    aria-label="Copy to Clipboard"
    @click.stop="copyNoteContent(source)"
  >
    <UiIcon name="clipboard" class="w-5 h-5" />
  </button>
</template>

<script setup lang="ts">
import type { CopyableNote } from '~/composables/useClipboard'

// Copies a note's text; hidden when there is nothing to copy.
defineProps<{ source?: CopyableNote }>()

const { canCopyNote, copyNoteContent } = useClipboard()
</script>
