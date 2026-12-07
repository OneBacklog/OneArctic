<template>
  <div class="border-t-transparent rounded-full animate-spin flex-shrink-0" :class="SIZE_CLASSES[size]" />
</template>

<script setup lang="ts">
withDefaults(defineProps<{ size?: 'sm' | 'md' | 'lg' }>(), { size: 'sm' })

const SIZE_CLASSES = {
  sm: 'w-3 h-3 border border-nord-frost',
  md: 'w-4 h-4 border border-nord-frost',
  lg: 'w-5 h-5 border-2 border-nord-aurora',
}
</script>
