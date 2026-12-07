<template>
  <ul
    v-if="files.length > 0"
    class="grid gap-1 rounded-t-xl overflow-hidden"
    :class="files.length === 1 ? 'grid-cols-1' : 'grid-cols-2'"
  >
    <li
      v-for="file in files"
      :key="`${file.name}-${file.lastModified}`"
      class="relative group"
    >
      <img
        :src="getUrl(file)"
        :alt="file.name"
        class="w-full object-cover"
        :class="files.length === 1 ? 'max-h-56' : 'h-32'"
      >

      <AttachmentRemoveButton
        :name="file.name"
        title="Remove Image"
        message="Remove Image?"
        confirm-label="Remove"
        @confirm="emit('remove', file)"
      />
    </li>
  </ul>
</template>

<script setup lang="ts">
// Previews of images picked for a note that hasn't been created yet.
const props = defineProps<{ files: File[] }>()
const emit = defineEmits<{ remove: [file: File] }>()

const urlCache = new Map<File, string>()

const getUrl = (file: File): string => {
  if (!urlCache.has(file)) urlCache.set(file, URL.createObjectURL(file))
  return urlCache.get(file)!
}

watch(() => props.files, (newFiles) => {
  const newSet = new Set(newFiles)
  urlCache.forEach((url, file) => {
    if (!newSet.has(file)) { URL.revokeObjectURL(url); urlCache.delete(file) }
  })
})

onUnmounted(() => { urlCache.forEach((url) => URL.revokeObjectURL(url)); urlCache.clear() })
</script>
