import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import demo from '@/demo.json'
import type { Demo } from '@/lib/types'

const d = demo as unknown as Demo
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const err = (status: number, code: string, message: string) => json(status, { error: { code, message } })
const board = { day: '2026-12-25', today: [{ rank: 1, nickname: 'Pixel', score: 91, survived: true }, { rank: 2, nickname: 'Nova', score: 84, survived: true }], all_time: [] }

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response> | undefined
let calls: { url: string; init?: RequestInit }[]
function mockFetch(handler: Handler) {
  calls = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    if (url === '/api/leaderboard') return json(200, board)
    return (await handler(url, init)) ?? err(500, 'unmocked', `no mock for ${url}`)
  }))
}
const answerFor = (round: number, finished: boolean) => ({
  round, answers: d.rounds[round - 1]!.answers, suspicion: d.rounds[round - 1]!.suspicion, reasons: d.rounds[round - 1]!.reasons, finished, timed_out: false,
  next: finished ? null : { round: round + 1, question: d.rounds[round]!.question, seconds_left: 45, duration: 45 },
})

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('App', () => {
  it('plays a whole mocked game: lobby, 3 rounds, result, nickname', async () => {
    const user = userEvent.setup()
    let round = 0
    let named: string | null = null
    mockFetch((url, init) => {
      if (url === '/api/games' && init?.method === 'POST')
        return json(201, { game_id: 'g1', player_letter: 'C', round: 1, rounds: 3, question: d.rounds[0]!.question, seconds_left: 45, duration: 45, day: '2026-12-25' })
      if (url === '/api/games/g1/start') return json(200, { round: round + 1, seconds_left: 45, duration: 45 })
      if (url === '/api/games/g1/answer') { round += 1; return json(200, answerFor(round, round === 3)) }
      if (url === '/api/games/g1/result') return json(200, { ...d.result, game_id: 'g1', nickname: named, rank: named ? 2 : null })
      if (url === '/api/games/g1/nickname') {
        const nick = JSON.parse(String(init?.body)).nickname
        if (nick === 'badword') return err(422, 'bad_nickname', 'Pick a friendlier nickname.')
        named = nick
        return json(200, { nickname: nick, rank: 2 })
      }
    })
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: /Reverse Turing/ })).toBeInTheDocument()
    expect(await screen.findByText('Pixel')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Start the game/ }))
    for (let r = 1; r <= 3; r++) {
      expect(await screen.findByRole('heading', { name: `Round ${r} of 3` })).toBeInTheDocument()
      expect(screen.getByText(d.rounds[r - 1]!.question)).toBeInTheDocument()
      await user.type(screen.getByLabelText('Your answer'), `my answer ${r}`)
      await user.keyboard('{Control>}{Enter}{/Control}')
      expect(await screen.findByRole('heading', { name: new RegExp(`Round ${r} of 3: answers`) })).toBeInTheDocument()
      expect(screen.getByText('Player D:', { exact: false })).toBeInTheDocument()
      expect(JSON.parse(String(calls.filter((c) => c.url.endsWith('/answer')).at(-1)!.init!.body))).toEqual({ text: `my answer ${r}`, round: r })
      await user.click(screen.getByRole('button', { name: r === 3 ? /See the verdict/ : /Next round/ }))
    }
    expect(await screen.findByTestId('verdict')).toHaveTextContent(d.result.survived ? 'Survived' : 'Caught')
    expect(screen.getByText('Your score', { selector: 'p' }).previousElementSibling).toHaveTextContent(String(d.result.score))

    await user.type(screen.getByLabelText(/Add your score/), 'badword')
    await user.click(screen.getByRole('button', { name: 'Save nickname' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('friendlier')
    await user.clear(screen.getByLabelText(/Add your score/))
    await user.type(screen.getByLabelText(/Add your score/), 'Moth')
    await user.click(screen.getByRole('button', { name: 'Save nickname' }))
    expect(await screen.findByText(/Saved as/)).toHaveTextContent('Moth')
    expect(localStorage.getItem('rtg.game')).toBe('g1')
    await user.click(screen.getByRole('button', { name: /Play again/ }))
    expect(await screen.findByRole('button', { name: /Start the game/ })).toBeInTheDocument()
    expect(localStorage.getItem('rtg.game')).toBeNull()
  })

  it('resumes a game mid-round after a refresh and clears a 404', async () => {
    localStorage.setItem('rtg.game', 'g9')
    mockFetch((url) => url === '/api/games/g9' ? json(200, { game_id: 'g9', status: 'playing', player_letter: 'B', round: 2, rounds: 3, question: 'Resumed question?', seconds_left: 31, duration: 45, history: [d.rounds[0]], nickname: null }) : undefined)
    const { unmount } = render(<App />)
    expect(await screen.findByRole('heading', { name: 'Round 2 of 3' })).toBeInTheDocument()
    expect(screen.getByText('Resumed question?')).toBeInTheDocument()
    expect(screen.getByTestId('countdown')).toHaveTextContent(/3[01]/)
    unmount()

    mockFetch((url) => url === '/api/games/g9' ? err(404, 'not_found', 'Gone.') : undefined)
    render(<App />)
    expect(await screen.findByRole('button', { name: /Start the game/ })).toBeInTheDocument()
    expect(localStorage.getItem('rtg.game')).toBeNull()
  })

  it('keeps the text and offers Retry on a 503, then succeeds', async () => {
    const user = userEvent.setup()
    localStorage.setItem('rtg.game', 'g2')
    let tries = 0
    mockFetch((url) => {
      if (url === '/api/games/g2') return json(200, { game_id: 'g2', status: 'playing', player_letter: 'A', round: 1, rounds: 3, question: 'Q?', seconds_left: 40, duration: 45, history: [], nickname: null })
      if (url === '/api/games/g2/answer') return ++tries === 1 ? err(503, 'ai_unavailable', 'The AI players are busy. Your answer is safe.') : json(200, answerFor(1, false))
    })
    render(<App />)
    await user.type(await screen.findByLabelText('Your answer'), 'keep me')
    await user.click(screen.getByRole('button', { name: /Submit answer/ }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Your answer is safe')
    expect(screen.getByLabelText('Your answer')).toHaveValue('keep me')
    await user.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: /answers/ })).toBeInTheDocument()
    expect(tries).toBe(2)
  })

  it('offers the sample game when the quota is used up, and plays it without the network', async () => {
    const user = userEvent.setup()
    mockFetch((url, init) => url === '/api/games' && init?.method === 'POST' ? err(429, 'site_limit', "Today's games are used up.") : undefined)
    render(<App />)
    await user.click(await screen.findByRole('button', { name: /Start the game/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('used up')
    const before = calls.length
    await user.click(screen.getByRole('button', { name: 'Watch a sample game' }))
    expect(screen.getByText('Sample game')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Next round/ }))
    await user.click(screen.getByRole('button', { name: /Next round/ }))
    await user.click(screen.getByRole('button', { name: /See the verdict/ }))
    await waitFor(() => expect(screen.getByTestId('verdict')).toHaveTextContent(d.result.survived ? 'Survived' : 'Caught'))
    expect(screen.queryByLabelText(/Add your score/)).toBeNull()
    expect(calls.length).toBe(before)
  })
})
