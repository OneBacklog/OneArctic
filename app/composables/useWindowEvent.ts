/** Listen to a window event for as long as the calling component is mounted. */
export function useWindowEvent<K extends keyof WindowEventMap>(
  type: K,
  handler: (event: WindowEventMap[K]) => void,
  options?: AddEventListenerOptions,
) {
  onMounted(() => window.addEventListener(type, handler, options))
  onUnmounted(() => window.removeEventListener(type, handler, options))
}
