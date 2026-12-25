import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, isQuota, isRetryable, toApiError } from './api'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
afterEach(() => vi.unstubAllGlobals())

describe('toApiError', () => {
  it('reads the error envelope', () => {
    const e = toApiError(429, { error: { code: 'game_busy', message: 'Busy.', retry_after: 7.2 } })
    expect(e).toBeInstanceOf(ApiError)
    expect([e.status, e.code, e.message, e.retryAfter]).toEqual([429, 'game_busy', 'Busy.', 8])
  })
  it('leaves retryAfter out when absent', () => {
    expect(toApiError(429, { error: { code: 'visitor_limit', message: 'Limit.' } }).retryAfter).toBeUndefined()
  })
  it('falls back for a body without an envelope', () => {
    const e = toApiError(502, '<html>')
    expect([e.status, e.code]).toEqual([502, 'bad_response'])
  })
})

describe('api calls', () => {
  it('throws ApiError from a failing response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(404, { error: { code: 'not_found', message: 'Gone.' } })))
    await expect(api.getGame('x')).rejects.toMatchObject({ status: 404, code: 'not_found', message: 'Gone.' })
  })
  it('maps a dropped connection to a network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed')))
    await expect(api.leaderboard()).rejects.toMatchObject({ status: 0, code: 'network' })
  })
  it('maps an empty success body to bad_response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 200 })))
    await expect(api.getGame('x')).rejects.toMatchObject({ code: 'bad_response' })
  })
  it('posts the answer as {text, round}', async () => {
    const f = vi.fn().mockResolvedValue(json(200, { round: 1 }))
    vi.stubGlobal('fetch', f)
    await api.answer('g1', 'hi', 2)
    expect(f).toHaveBeenCalledWith('/api/games/g1/answer', expect.objectContaining({ method: 'POST', body: JSON.stringify({ text: 'hi', round: 2 }) }))
  })
  it('classifies retryable and quota errors', () => {
    expect(isRetryable({ status: 503, code: 'busy' })).toBe(true)
    expect(isRetryable({ status: 0, code: 'network' })).toBe(true)
    expect(isRetryable({ status: 422, code: 'bad_nickname' })).toBe(false)
    expect(isQuota({ code: 'site_limit' })).toBe(true)
    expect(isQuota({ code: 'busy' })).toBe(false)
  })
})
