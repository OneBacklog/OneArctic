/** A countdown in whole seconds. `onDone` runs when it reaches zero. */
export function useCountdown(onDone?: () => void) {
  const secondsLeft = ref(0)
  let timer: ReturnType<typeof setInterval> | null = null

  const stop = () => {
    if (timer) clearInterval(timer)
    timer = null
  }

  const start = (seconds: number) => {
    stop()
    secondsLeft.value = seconds
    timer = setInterval(() => {
      secondsLeft.value--
      if (secondsLeft.value > 0) return
      secondsLeft.value = 0
      stop()
      onDone?.()
    }, 1000)
  }

  onUnmounted(stop)

  return { secondsLeft: readonly(secondsLeft), start }
}
