const SWIPE_THRESHOLD_PX = 50

/**
 * Keyboard (arrow keys) and swipe navigation for the lightbox while it is open and
 * `enabled` (e.g. not while a confirm dialog is showing).
 */
export function useLightboxNavigation(
  enabled: MaybeRefOrGetter<boolean>,
  onPrev: () => void,
  onNext: () => void,
) {
  let touchStartX = 0

  useWindowEvent('keydown', (e) => {
    if (!toValue(enabled)) return
    if (e.key === 'ArrowLeft') onPrev()
    if (e.key === 'ArrowRight') onNext()
  })

  useWindowEvent('touchstart', (e) => { touchStartX = e.touches[0]?.clientX ?? 0 }, { passive: true })

  useWindowEvent('touchend', (e) => {
    if (!toValue(enabled)) return
    const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX) return
    if (dx < 0) onNext()
    else onPrev()
  }, { passive: true })
}
