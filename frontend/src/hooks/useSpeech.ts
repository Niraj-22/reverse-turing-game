import { useCallback, useEffect } from 'react'

export const speechSupported = () =>
  typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'

/** Reads lines aloud when `enabled` and the browser can. Stops when the screen that asked for it goes away. */
export function useSpeech(enabled: boolean) {
  const cancel = useCallback(() => {
    if (speechSupported()) window.speechSynthesis.cancel()
  }, [])
  const speak = useCallback(
    (lines: string[]) => {
      if (!enabled || !speechSupported()) return
      window.speechSynthesis.cancel()
      for (const line of lines) window.speechSynthesis.speak(new SpeechSynthesisUtterance(line))
    },
    [enabled],
  )
  return { supported: speechSupported(), speak, cancel }
}

/** Reads `lines` once when the component mounts (and again if the switch is turned on), and cancels on leaving. */
export function useReadAloud(enabled: boolean, lines: string[], key: string) {
  const { speak, cancel } = useSpeech(enabled)
  useEffect(() => {
    speak(lines)
    return cancel
    // `key` stands for the content of `lines`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speak, cancel, key])
}

export function useFocusOnMount<T extends HTMLElement>() {
  return useCallback((el: T | null) => el?.focus({ preventScroll: false }), [])
}
