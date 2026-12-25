import { PLAYER } from '@/lib/players'
import type { Letter } from '@/lib/types'
import { cn } from '@/lib/utils'

const SEGMENTS = 20

/** 20 LED segments that light one after another, in the player's colour. The number is mono. */
export function LedMeter({ letter, value, delay = 0, highlight }: { letter: Letter; value: number; delay?: number; highlight?: boolean }) {
  const lit = Math.round((Math.min(100, Math.max(0, value)) / 100) * SEGMENTS)
  return (
    <div className="flex items-center gap-3">
      <div aria-hidden="true" className="flex h-6 flex-1 gap-[3px]">
        {Array.from({ length: SEGMENTS }, (_, j) => (
          <span
            key={j}
            className={cn('h-full flex-1 rounded-[3px]', j < lit ? cn(PLAYER[letter].solid, 'animate-led') : 'bg-line')}
            style={j < lit ? { animationDelay: `${delay + j * 0.04}s` } : undefined}
          />
        ))}
      </div>
      <span className={cn('w-12 shrink-0 text-right font-mono text-base font-bold tabular-nums', highlight && 'rounded-md bg-paper px-1 text-ink')}>{value}%</span>
    </div>
  )
}
