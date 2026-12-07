const searchFocusTrigger = ref(0)

export function useAppShortcuts() {
  return { searchFocusTrigger }
}

/** Install the app-wide keyboard shortcuts. Call once, from the signed-in layout. */
export function registerAppShortcuts() {
  useWindowEvent('keydown', (e) => {
    if (!e.ctrlKey && !e.metaKey) return
    // Ctrl/Cmd+F focuses the app's search instead of the browser's find bar
    if (e.key === 'f') {
      e.preventDefault()
      searchFocusTrigger.value++
    }
  })
}
