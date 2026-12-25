import { cn } from '@/lib/utils'

const SEGMENTS = 30

/** The round clock: a big mono readout and a segmented bar that drains. Coral and pulsing in the last 10 seconds. */
export function Stopwatch({ left, duration, className }: { left: number; duration: number; className?: string }) {
  const urgent = left <= 10
  const fraction = Math.min(1, Math.max(0, left / duration))
  const lit = Math.ceil(fraction * SEGMENTS)
  const mm = Math.floor(left / 60)
  const ss = String(left % 60).padStart(2, '0')
  return (
    <div className={cn('rounded-lg border-2 bg-surface p-4 shadow-hard', urgent ? 'border-coral' : 'border-line', className)} data-urgent={urgent} data-testid="countdown">
      <div className="flex items-baseline justify-between gap-3">
        <span className={cn('origin-left font-mono text-6xl leading-none font-bold tabular-nums sm:text-7xl', urgent ? 'animate-urgent text-coral' : 'text-foreground')}>
          {mm}:{ss}
        </span>
        <span className="text-sm font-semibold text-muted-foreground">left on the clock</span>
      </div>
      <div aria-hidden="true" className="mt-3 flex h-4 gap-[3px]">
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span key={i} className={cn('h-full flex-1 rounded-[3px] transition-colors', i < lit ? (urgent ? 'animate-seg-urgent bg-coral' : 'bg-paper') : 'bg-line')} />
        ))}
      </div>
    </div>
  )
}
