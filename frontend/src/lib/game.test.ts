import { describe, expect, it } from 'vitest'
import demo from '@/demo.json'
import { endsAtFrom, initialState, reducer, secondsLeft, shareText, type GameState } from './game'
import type { AnswerResponse, Demo, GameSnapshot, RoundView } from './types'

const d = demo as unknown as Demo
const NOW = 1_000_000
const view = (round: number): RoundView => d.rounds[round - 1]!
const snapshot = (over: Partial<GameSnapshot> = {}): GameSnapshot => ({
  game_id: 'g1', status: 'playing', player_letter: 'C', round: 2, rounds: 3, question: 'Q2', seconds_left: 30, duration: 45,
  history: [view(1)], nickname: null, ...over,
})
const answerRes = (round: number, finished: boolean): AnswerResponse => ({
  round, answers: view(round).answers, suspicion: view(round).suspicion, reasons: view(round).reasons, finished, timed_out: false,
  next: finished ? null : { round: round + 1, question: `Q${round + 1}`, seconds_left: 44, duration: 45 },
})

describe('countdown maths', () => {
  it('turns seconds_left into an end time and back', () => {
    const end = endsAtFrom(45, NOW)
    expect(secondsLeft(end, NOW)).toBe(45)
    expect(secondsLeft(end, NOW + 1)).toBe(45)
    expect(secondsLeft(end, NOW + 1000)).toBe(44)
    expect(secondsLeft(end, NOW + 44_001)).toBe(1)
    expect(secondsLeft(end, NOW + 45_000)).toBe(0)
    expect(secondsLeft(end, NOW + 90_000)).toBe(0)
  })
})

describe('reducer', () => {
  it('starts in boot and goes to the lobby with no saved game', () => {
    expect(initialState.phase).toBe('boot')
    expect(reducer(initialState, { type: 'no_game' }).phase).toBe('lobby')
  })
  it('starts a game on the round screen with a clock', () => {
    const s = reducer(reducer(initialState, { type: 'start_requested' }), {
      type: 'started', now: NOW,
      game: { game_id: 'g1', player_letter: 'B', round: 1, rounds: 3, question: 'Q1', seconds_left: 45, duration: 45, day: '2026-12-25' },
    })
    expect([s.phase, s.letter, s.round, s.endsAt]).toEqual(['round', 'B', 1, NOW + 45_000])
  })
  it('goes back to the lobby with the message when a game cannot start', () => {
    const s = reducer({ ...initialState, phase: 'starting' }, { type: 'failed', error: { kind: 'start', status: 429, code: 'site_limit', message: 'Used up.' } })
    expect([s.phase, s.error?.code]).toEqual(['lobby', 'site_limit'])
  })
  it('walks reveal -> next round -> final', () => {
    let s = reducer(initialState, { type: 'resumed', now: NOW, viewingReveal: false, game: snapshot({ round: 1, history: [], seconds_left: 45 }) })
    s = { ...s, question: 'Q1' }
    s = reducer(s, { type: 'submit_requested' })
    expect(s.busy).toBe(true)
    s = reducer(s, { type: 'answered', res: answerRes(1, false), now: NOW + 5000 })
    expect([s.phase, s.busy, s.finished, s.history.length, s.reveal?.question]).toEqual(['reveal', false, false, 1, 'Q1'])
    s = reducer(s, { type: 'continue' })
    expect([s.phase, s.round, s.question, s.endsAt]).toEqual(['round', 2, 'Q2', 0])
    s = reducer(s, { type: 'answered', res: answerRes(2, false), now: NOW })
    s = reducer(reducer(s, { type: 'continue' }), { type: 'answered', res: answerRes(3, true), now: NOW })
    expect([s.finished, s.next]).toEqual([true, null])
    s = reducer(s, { type: 'verdict_requested' })
    expect([s.phase, s.result]).toEqual(['final', null])
    s = reducer(s, { type: 'result_loaded', result: d.result })
    expect(s.result?.score).toBe(d.result.score)
  })
  it('keeps the round screen and the error when an answer fails (so the text can be retried)', () => {
    const s = reducer({ ...initialState, phase: 'round', busy: true }, { type: 'failed', error: { kind: 'answer', status: 503, code: 'busy', message: 'Try again.' } })
    expect([s.phase, s.busy, s.error?.status]).toEqual(['round', false, 503])
  })
  it('does not duplicate history when the same round is answered twice', () => {
    let s: GameState = { ...initialState, phase: 'round', round: 1, question: 'Q1' }
    s = reducer(s, { type: 'answered', res: answerRes(1, false), now: NOW })
    s = reducer(s, { type: 'answered', res: answerRes(1, false), now: NOW })
    expect(s.history).toHaveLength(1)
  })
  it('stores the nickname and rank', () => {
    const s = reducer({ ...initialState, phase: 'final', result: d.result }, { type: 'nicknamed', nickname: 'Pixel', rank: 3 })
    expect([s.result?.nickname, s.result?.rank]).toEqual(['Pixel', 3])
  })
})

describe('resume', () => {
  it('resumes mid-round with the right clock', () => {
    const s = reducer(initialState, { type: 'resumed', game: snapshot(), now: NOW, viewingReveal: false })
    expect([s.phase, s.round, s.question, s.endsAt, s.history.length]).toEqual(['round', 2, 'Q2', NOW + 30_000, 1])
  })
  it('resumes on a reveal when the visitor was reading one', () => {
    const s = reducer(initialState, { type: 'resumed', game: snapshot(), now: NOW, viewingReveal: true })
    expect([s.phase, s.reveal?.round, s.next?.round]).toEqual(['reveal', 1, 2])
    expect(reducer(s, { type: 'continue' }).phase).toBe('round')
  })
  it('resumes a finished game on the final screen, or on the last reveal', () => {
    const done = snapshot({ status: 'finished', round: 3, question: null, seconds_left: 0, history: d.rounds })
    expect(reducer(initialState, { type: 'resumed', game: done, now: NOW, viewingReveal: false }).phase).toBe('final')
    const s = reducer(initialState, { type: 'resumed', game: done, now: NOW, viewingReveal: true })
    expect([s.phase, s.finished, s.reveal?.round]).toEqual(['reveal', true, 3])
  })
})

describe('sample game', () => {
  it('plays through the demo with no server', () => {
    let s = reducer(initialState, { type: 'sample_started', demo: d })
    expect([s.sample, s.phase, s.reveal?.round, s.finished]).toEqual([true, 'reveal', 1, false])
    s = reducer(reducer(s, { type: 'continue' }), { type: 'continue' })
    expect([s.reveal?.round, s.finished]).toEqual([3, true])
    s = reducer(s, { type: 'verdict_requested' })
    expect([s.phase, s.result?.survived]).toEqual(['final', d.result.survived])
  })
})

describe('shareText', () => {
  it('mentions the outcome, score and link', () => {
    const t = shareText(d.result, 'https://x.test')
    expect(t).toContain(d.result.survived ? 'survived' : 'caught me')
    expect(t).toContain(String(d.result.score))
    expect(t).toContain('https://x.test')
  })
})

describe('the next round clock', () => {
  it('stays unstarted after Next round until the server starts it', () => {
    let s = reducer({ ...initialState, phase: 'reveal', next: { round: 2, question: 'Q2?', seconds_left: 45, duration: 45, endsAt: 99 } }, { type: 'continue' })
    expect(s.phase).toBe('round')
    expect(s.endsAt).toBe(0)
    s = reducer(s, { type: 'round_started', seconds: 45, now: 1000 })
    expect(s.endsAt).toBe(46000)
  })
  it('resumes an unstarted round without a running clock', () => {
    const game = { game_id: 'g', status: 'playing', player_letter: 'A', round: 2, rounds: 3, question: 'Q?', seconds_left: 45, started: false, duration: 45, history: [], nickname: null } satisfies GameSnapshot
    expect(reducer(initialState, { type: 'resumed', game: { ...game }, now: 5, viewingReveal: false }).endsAt).toBe(0)
    expect(reducer(initialState, { type: 'resumed', game: { ...game, started: true }, now: 5, viewingReveal: false }).endsAt).toBe(45005)
  })
})
