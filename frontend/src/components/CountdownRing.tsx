import { cn } from '@/lib/utils'

const R = 44
const C = 2 * Math.PI * R

/** The round clock. Lime while there is time, red and pulsing in the last 10 seconds. */
export function CountdownRing({ left, duration, className }: { left: number; duration: number; className?: string }) {
  const urgent = left <= 10
  const fraction = Math.min(1, Math.max(0, left / duration))
  return (
    <div className={cn('relative size-32 shrink-0 sm:size-40', className)} data-urgent={urgent} data-testid="countdown">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={R} fill="none" strokeWidth="6" className="stroke-white/10" />
        <circle
          cx="50" cy="50" r={R} fill="none" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - fraction)}
          className={cn('transition-[stroke-dashoffset,stroke] duration-1000 ease-linear', urgent ? 'stroke-destructive' : 'stroke-primary')}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn('font-mono text-4xl font-bold tabular-nums sm:text-5xl', urgent ? 'animate-urgent text-destructive' : 'text-foreground')}>{left}</span>
        <span className="font-mono text-xs text-muted-foreground">seconds</span>
      </div>
    </div>
  )
}
