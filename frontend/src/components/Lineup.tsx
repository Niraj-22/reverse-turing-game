import { LETTERS, type Letter } from '@/lib/types'
import { PLAYER } from '@/lib/players'
import { cn } from '@/lib/utils'

/** Four tiles in a row, like a police lineup. A light sweeps along them. Decoration for the lobby. */
export function LineupHero() {
  return (
    <ul aria-hidden="true" className="grid grid-cols-4 gap-2 sm:gap-3">
      {LETTERS.map((l, i) => (
        <li key={l} className={cn('relative flex aspect-[3/4] flex-col items-center justify-end overflow-hidden rounded-xl border bg-card pb-3', PLAYER[l].border)}>
          {/* height marks, like the wall behind a lineup */}
          <div className="absolute inset-y-0 left-0 w-2 opacity-40" style={{ backgroundImage: 'repeating-linear-gradient(to bottom, currentColor 0 1px, transparent 1px 12px)' }} />
          <div className={cn('absolute inset-0 animate-scan', PLAYER[l].tint)} style={{ animationDelay: `${i * 1.1}s` }} />
          <div className="relative mb-2 size-9 rounded-full bg-white/10 sm:size-12" />
          <div className="relative -mb-3 h-10 w-3/4 rounded-t-3xl bg-white/10 sm:h-14" />
          <span className={cn('relative mt-3 font-mono text-xl font-bold sm:text-2xl', PLAYER[l].text)}>{l}</span>
        </li>
      ))}
    </ul>
  )
}

/** Three dots that bounce: someone is writing. */
export function TypingDots({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn('inline-flex gap-1', className)}>
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-1.5 animate-dots rounded-full bg-current" style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
    </span>
  )
}

/** While the answer is on its way: yours is in, the others are still writing. */
export function WaitingLineup({ you }: { you: Letter }) {
  return (
    <ul className="grid grid-cols-4 gap-2">
      {LETTERS.map((l) => (
        <li key={l} className={cn('flex flex-col items-center gap-2 rounded-xl border px-1 py-3', PLAYER[l].border, PLAYER[l].tint)}>
          <span className={cn('font-mono text-xl font-bold', PLAYER[l].text)}>{l}</span>
          {l === you ? <span className="font-mono text-xs text-muted-foreground">sent</span> : <TypingDots className={PLAYER[l].text} />}
        </li>
      ))}
    </ul>
  )
}
