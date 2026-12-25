import { useEffect, useRef, useState } from 'react'
import { secondsLeft } from '@/lib/game'

/**
 * Seconds left until `endsAt`, recomputed from the clock on every tick (so a throttled background tab
 * or a refresh stays right). Calls `onExpire` once when it reaches 0 while `enabled`.
 */
export function useCountdown(endsAt: number, enabled = true, onExpire?: () => void): number {
  const [now, setNow] = useState(() => Date.now())
  const expire = useRef(onExpire)
  useEffect(() => {
    expire.current = onExpire
  })
  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const id = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [endsAt])
  const left = endsAt > 0 ? secondsLeft(endsAt, now) : 0
  const fired = useRef<number | null>(null)
  useEffect(() => {
    if (!enabled || left > 0 || endsAt <= 0 || fired.current === endsAt) return
    fired.current = endsAt
    expire.current?.()
  }, [left, enabled, endsAt])
  return left
}
