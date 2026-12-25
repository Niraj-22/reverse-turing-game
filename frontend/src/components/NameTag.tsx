import type { ReactNode } from 'react'
import { PLAYER } from '@/lib/players'
import type { Letter } from '@/lib/types'
import { cn } from '@/lib/utils'

interface Props {
  letter: Letter
  /** Static idle tilt in degrees; the tag hangs from its strap. */
  tilt?: number
  /** When set, the tag starts face down (a "?") and flips over after this many seconds. */
  flipAfter?: number
  children: ReactNode
  className?: string
}

/** A lanyard-style name tag: strap, slot, then a solid player-colour card. Used for the lobby lineup and who-was-who. */
export function NameTag({ letter, tilt = 0, flipAfter, children, className }: Props) {
  const p = PLAYER[letter]
  const flips = flipAfter !== undefined
  return (
    <div className={cn('flex origin-top flex-col items-center [perspective:900px]', className)} style={{ rotate: `${tilt}deg` }}>
      <div aria-hidden="true" className="h-7 w-3 rounded-b-sm border-x-2 border-b-2 border-line bg-surface-2" />
      <div className="relative -mt-1 w-full">
        <div className={cn('relative w-full rounded-lg border-2 border-ink px-3 pt-5 pb-3 shadow-hard', p.solidInk, flips && 'animate-flip-in')} style={flips ? { animationDelay: `${flipAfter + 0.25}s` } : undefined}>
          <span aria-hidden="true" className="absolute top-2 left-1/2 h-2 w-8 -translate-x-1/2 rounded-full bg-ink" />
          {children}
        </div>
        {flips && (
          <div
            aria-hidden="true"
            className="absolute inset-0 flex animate-flip-out items-center justify-center rounded-lg border-2 border-line bg-surface-2 font-mono text-5xl font-bold text-muted-foreground shadow-hard"
            style={{ animationDelay: `${flipAfter}s` }}
          >
            ?
          </div>
        )}
      </div>
    </div>
  )
}
