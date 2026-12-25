import { useEffect, useState } from 'react'
import { reducedMotion } from '@/lib/utils'

/** A number ticker: counts up from 0 to `value` after `delay` seconds, easing out. */
export function ScoreTicker({ value, delay = 0, duration = 1.2, className }: { value: number; delay?: number; duration?: number; className?: string }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (reducedMotion()) return
    let raf = 0
    const start = window.setTimeout(() => {
      const t0 = performance.now()
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0) / (duration * 1000))
        setN(Math.round(value * (1 - Math.pow(1 - t, 3))))
        if (t < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, delay * 1000)
    return () => {
      window.clearTimeout(start)
      cancelAnimationFrame(raf)
    }
  }, [value, delay, duration])
  return <span className={className}>{reducedMotion() ? value : n}</span>
}
