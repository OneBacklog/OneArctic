<template>
  <button
    v-if="!confirming"
    type="button"
    class="absolute top-1 right-1 w-7 h-7 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity hover:bg-nord-ember/80"
    :title="title"
    :aria-label="`${confirmLabel} ${name}`"
    @click.stop="confirming = true"
  >
    <UiIcon name="trash" class="w-3.5 h-3.5 text-white" />
  </button>

  <UiInlineConfirm
    v-else
    :message="message"
    :confirm-label="confirmLabel"
    @confirm="confirming = false; emit('confirm')"
    @cancel="confirming = false"
  />
</template>

<script setup lang="ts">
// Remove button in the corner of an image tile (a `relative group` element), with an inline confirmation.
defineProps<{
  /** Name of the image, for the accessible label */
  name: string
  title: string
  /** Question shown before removing, e.g. "Delete Image?" */
  message: string
  /** The action's verb, e.g. "Delete" */
  confirmLabel: string
}>()
const emit = defineEmits<{ confirm: [] }>()

const confirming = ref(false)
</script>
