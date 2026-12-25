import type { AnswerResponse, CreatedGame, GameResult, GameSnapshot, Leaderboard } from './types'

/** Any failure of a call: the server's error envelope, or a network or format problem (status 0). */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly retryAfter?: number
  constructor(status: number, code: string, message: string, retryAfter?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

const NETWORK = "Can't reach the game right now. Check your connection and try again."
const BAD_RESPONSE = 'The game sent something unexpected. Try again in a moment.'

/** Turns an HTTP status and a parsed body into an ApiError, following the envelope in docs/api.md. */
export function toApiError(status: number, body: unknown): ApiError {
  const err = (body as { error?: { code?: unknown; message?: unknown; retry_after?: unknown } } | null)?.error
  if (err && typeof err.code === 'string') {
    const retry = typeof err.retry_after === 'number' && err.retry_after > 0 ? Math.ceil(err.retry_after) : undefined
    return new ApiError(status, err.code, typeof err.message === 'string' ? err.message : BAD_RESPONSE, retry)
  }
  return new ApiError(status, 'bad_response', BAD_RESPONSE)
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'network', NETWORK)
  }
  let parsed: unknown = null
  try {
    parsed = await res.json()
  } catch {
    // An empty or non-JSON body is handled below.
  }
  if (!res.ok) throw toApiError(res.status, parsed)
  if (parsed === null || typeof parsed !== 'object') throw new ApiError(res.status, 'bad_response', BAD_RESPONSE)
  return parsed as T
}

export const api = {
  createGame: () => request<CreatedGame>('/games', {}),
  getGame: (id: string) => request<GameSnapshot>(`/games/${id}`),
  startRound: (id: string) => request<{ round: number; seconds_left: number; duration: number }>(`/games/${id}/start`, {}),
  answer: (id: string, text: string, round: number) => request<AnswerResponse>(`/games/${id}/answer`, { text, round }),
  result: (id: string) => request<GameResult>(`/games/${id}/result`),
  nickname: (id: string, nickname: string) => request<{ nickname: string; rank: number }>(`/games/${id}/nickname`, { nickname }),
  leaderboard: () => request<Leaderboard>('/leaderboard'),
}

/** True when asking again with the same request is the right thing to offer. */
export const isRetryable = (e: { status: number; code: string }) => e.status === 0 || e.status === 503 || e.code === 'game_busy'
/** The 429s that mean the AI quota is used up, where the sample game is the useful alternative. */
export const isQuota = (e: { code: string }) => e.code === 'visitor_limit' || e.code === 'site_limit' || e.code === 'game_busy'
