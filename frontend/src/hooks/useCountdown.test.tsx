import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { endsAtFrom } from '@/lib/game'
import { useCountdown } from './useCountdown'

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0)) })
afterEach(() => vi.useRealTimers())

describe('useCountdown', () => {
  it('counts down from seconds_left and expires once', () => {
    const onExpire = vi.fn()
    const end = endsAtFrom(3, Date.now())
    const { result } = renderHook(() => useCountdown(end, true, onExpire))
    expect(result.current).toBe(3)
    act(() => { vi.advanceTimersByTime(1000) })
    expect(result.current).toBe(2)
    expect(onExpire).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(3000) })
    expect(result.current).toBe(0)
    expect(onExpire).toHaveBeenCalledTimes(1)
  })
  it('stays right after the tab was throttled (jumps by the real clock)', () => {
    const end = endsAtFrom(45, Date.now())
    const { result } = renderHook(() => useCountdown(end))
    act(() => { vi.setSystemTime(Date.now() + 30_000); document.dispatchEvent(new Event('visibilitychange')) })
    expect(result.current).toBe(15)
  })
  it('does not fire while disabled', () => {
    const onExpire = vi.fn()
    const end = endsAtFrom(1, Date.now())
    renderHook(() => useCountdown(end, false, onExpire))
    act(() => { vi.advanceTimersByTime(3000) })
    expect(onExpire).not.toHaveBeenCalled()
  })
})
