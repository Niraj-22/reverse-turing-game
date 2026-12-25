import { PLAYER } from '@/lib/players'
import { cn } from '@/lib/utils'
import type { Letter } from '@/lib/types'

const SIZES = { sm: 'size-8 text-sm', md: 'size-10 text-base', lg: 'size-14 text-2xl' }

/** A player's letter in that player's colour. Letters are always mono. */
export function LetterBadge({ letter, size = 'md', className }: { letter: Letter; size?: keyof typeof SIZES; className?: string }) {
  const p = PLAYER[letter]
  return (
    <span
      aria-hidden="true"
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full border font-mono font-bold', SIZES[size], p.text, p.tint, p.border, className)}
    >
      {letter}
    </span>
  )
}
