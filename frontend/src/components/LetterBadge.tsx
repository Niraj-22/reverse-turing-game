import { PLAYER } from '@/lib/players'
import { cn } from '@/lib/utils'
import type { Letter } from '@/lib/types'

const SIZES = { sm: 'size-8 text-sm', md: 'size-11 text-lg', lg: 'size-16 text-3xl' }

/** The avatar chip: a player's letter on a solid fill of that player's colour, in ink. Letters are always mono. */
export function LetterBadge({ letter, size = 'md', className }: { letter: Letter; size?: keyof typeof SIZES; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full border-2 border-ink font-mono font-bold', SIZES[size], PLAYER[letter].solidInk, className)}
    >
      {letter}
    </span>
  )
}
