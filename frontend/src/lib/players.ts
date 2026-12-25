import type { Letter } from './types'

/** Full class names, so Tailwind can see them. */
export const PLAYER: Record<Letter, { text: string; solid: string; tint: string; border: string }> = {
  A: { text: 'text-player-a', solid: 'bg-player-a', tint: 'bg-player-a/10', border: 'border-player-a/35' },
  B: { text: 'text-player-b', solid: 'bg-player-b', tint: 'bg-player-b/10', border: 'border-player-b/35' },
  C: { text: 'text-player-c', solid: 'bg-player-c', tint: 'bg-player-c/10', border: 'border-player-c/35' },
  D: { text: 'text-player-d', solid: 'bg-player-d', tint: 'bg-player-d/10', border: 'border-player-d/35' },
}
