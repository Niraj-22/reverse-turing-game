/** localStorage that never throws (private mode, blocked storage). */
export const GAME_KEY = 'rtg.game'
export const REVEAL_KEY = 'rtg.reveal'
export const VOICE_KEY = 'rtg.voice'

export const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value)
    } catch {
      // Storage is optional: the game still plays, it just cannot resume after a refresh.
    }
  },
  remove(key: string) {
    try {
      localStorage.removeItem(key)
    } catch {
      // See above.
    }
  },
}
