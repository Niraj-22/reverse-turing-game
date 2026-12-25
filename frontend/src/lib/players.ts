import type { Letter } from './types'

/**
 * Full class names, so Tailwind can see them. Player colours are solid fills with ink text (all >= 4.5:1),
 * or the same colour as text on ink.
 */
export const PLAYER: Record<Letter, { text: string; solid: string; solidInk: string; border: string; outline: string }> = {
  A: { text: 'text-player-a', solid: 'bg-player-a', solidInk: 'bg-player-a text-ink', border: 'border-player-a', outline: 'outline-player-a' },
  B: { text: 'text-player-b', solid: 'bg-player-b', solidInk: 'bg-player-b text-ink', border: 'border-player-b', outline: 'outline-player-b' },
  C: { text: 'text-player-c', solid: 'bg-player-c', solidInk: 'bg-player-c text-ink', border: 'border-player-c', outline: 'outline-player-c' },
  D: { text: 'text-player-d', solid: 'bg-player-d', solidInk: 'bg-player-d text-ink', border: 'border-player-d', outline: 'outline-player-d' },
}

/** Staggered idle tilt for hanging name tags. */
export const TILT: Record<Letter, number> = { A: -3, B: 2, C: -2, D: 3 }
