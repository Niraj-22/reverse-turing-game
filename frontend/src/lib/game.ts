import type { AnswerResponse, CreatedGame, Demo, GameResult, GameSnapshot, Letter, Next, RoundView } from './types'

export interface UiError {
  kind: 'start' | 'answer' | 'result' | 'resume'
  status: number
  code: string
  message: string
  retryAfter?: number
}

export type Phase = 'boot' | 'lobby' | 'starting' | 'round' | 'reveal' | 'final'

export interface GameState {
  phase: Phase
  sample: boolean
  demo: Demo | null
  gameId: string | null
  letter: Letter | null
  round: number
  rounds: number
  question: string
  /** When this round's clock runs out (ms since epoch). Worked out when a response arrives. */
  endsAt: number
  duration: number
  history: RoundView[]
  /** The round being shown on the reveal screen. */
  reveal: RoundView | null
  /** True when `reveal` is the last round. */
  finished: boolean
  next: (Next & { endsAt: number }) | null
  result: GameResult | null
  /** An answer is on its way to the server. */
  busy: boolean
  error: UiError | null
}

export const initialState: GameState = {
  phase: 'boot', sample: false, demo: null, gameId: null, letter: null, round: 1, rounds: 3, question: '',
  endsAt: 0, duration: 45, history: [], reveal: null, finished: false, next: null, result: null, busy: false, error: null,
}

/** Whole seconds left on a clock that ends at `endsAt`. Counts up to the next second, so 0 means over. */
export const secondsLeft = (endsAt: number, now: number) => Math.max(0, Math.ceil((endsAt - now) / 1000))
export const endsAtFrom = (seconds: number, now: number) => now + seconds * 1000

export type Action =
  | { type: 'no_game' }
  | { type: 'start_requested' }
  | { type: 'started'; game: CreatedGame; now: number }
  | { type: 'resumed'; game: GameSnapshot; now: number; viewingReveal: boolean }
  | { type: 'round_started'; seconds: number; now: number }
  | { type: 'submit_requested' }
  | { type: 'answered'; res: AnswerResponse; now: number }
  | { type: 'failed'; error: UiError }
  | { type: 'dismiss_error' }
  | { type: 'continue' }
  | { type: 'verdict_requested' }
  | { type: 'result_loaded'; result: GameResult }
  | { type: 'nicknamed'; nickname: string; rank: number }
  | { type: 'sample_started'; demo: Demo }
  | { type: 'reset' }

const lobby: GameState = { ...initialState, phase: 'lobby' }

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'no_game':
    case 'reset':
      return lobby
    case 'start_requested':
      return { ...lobby, phase: 'starting' }
    case 'started': {
      const g = action.game
      return {
        ...lobby, phase: 'round', gameId: g.game_id, letter: g.player_letter, round: g.round, rounds: g.rounds,
        question: g.question, duration: g.duration, endsAt: endsAtFrom(g.seconds_left, action.now),
      }
    }
    case 'resumed': {
      const g = action.game
      const base = { ...lobby, gameId: g.game_id, letter: g.player_letter, round: g.round, rounds: g.rounds, history: g.history, duration: g.duration }
      const last = g.history[g.history.length - 1]
      if (g.status === 'finished') {
        if (action.viewingReveal && last) return { ...base, phase: 'reveal', reveal: last, finished: true }
        return { ...base, phase: 'final' }
      }
      const question = g.question ?? ''
      // endsAt 0 means the clock has not been started yet: the round screen asks the server to start it.
      const endsAt = g.started === false ? 0 : endsAtFrom(g.seconds_left, action.now)
      // Refreshed while reading a reveal: the server has already moved on, so show the reveal and keep the next round ready.
      if (action.viewingReveal && last && g.history.length === g.round - 1) {
        return {
          ...base, phase: 'reveal', reveal: last, question, endsAt,
          next: { round: g.round, question, seconds_left: g.seconds_left, duration: g.duration, endsAt },
        }
      }
      return { ...base, phase: 'round', question, endsAt }
    }
    case 'round_started':
      return { ...state, endsAt: endsAtFrom(action.seconds, action.now) }
    case 'submit_requested':
      return { ...state, busy: true, error: null }
    case 'answered': {
      const r = action.res
      const view: RoundView = { round: r.round, question: state.question, answers: r.answers, suspicion: r.suspicion, reasons: r.reasons }
      return {
        ...state, phase: 'reveal', busy: false, error: null, reveal: view, finished: r.finished,
        history: [...state.history.filter((h) => h.round !== r.round), view],
        next: r.next ? { ...r.next, endsAt: endsAtFrom(r.next.seconds_left, action.now) } : null,
      }
    }
    case 'failed':
      // A game that cannot start goes back to the lobby; everything else stays where it is, with the message.
      return { ...state, phase: action.error.kind === 'start' ? 'lobby' : state.phase, busy: false, error: action.error }
    case 'dismiss_error':
      return { ...state, error: null }
    case 'continue': {
      if (state.sample && state.demo && state.reveal) {
        const nextView = state.demo.rounds[state.reveal.round]
        return nextView ? { ...state, reveal: nextView, finished: nextView.round >= state.demo.rounds.length, history: [...state.history, nextView] } : state
      }
      const n = state.next
      if (!n) return state
      // The clock starts when the round screen asks the server for it, not while the visitor reads the reveal.
      return { ...state, phase: 'round', round: n.round, question: n.question, endsAt: 0, duration: n.duration, reveal: null, next: null, error: null }
    }
    case 'verdict_requested':
      if (state.sample && state.demo) return { ...state, phase: 'final', result: state.demo.result, error: null }
      return { ...state, phase: 'final', error: null }
    case 'result_loaded':
      return { ...state, result: action.result, error: null }
    case 'nicknamed':
      return state.result ? { ...state, result: { ...state.result, nickname: action.nickname, rank: action.rank } } : state
    case 'sample_started': {
      const first = action.demo.rounds[0]!
      return {
        ...lobby, phase: 'reveal', sample: true, demo: action.demo, letter: action.demo.player_letter, round: 1,
        rounds: action.demo.rounds.length, question: first.question, reveal: first, history: [first],
        finished: action.demo.rounds.length === 1,
      }
    }
  }
}

/** The text copied by the share button. */
export function shareText(r: GameResult, url: string): string {
  const outcome = r.survived ? 'I hid among three AIs and survived' : 'The AIs caught me'
  return `${outcome} in Reverse Turing. Score ${r.score}, and they found me ${r.human_percent}% human. Can you hide better? ${url}`
}

/** What the voice reads for a reveal. */
export function revealLines(v: RoundView): string[] {
  return [`Round ${v.round}.`, ...v.answers.map((a) => `Player ${a.letter} says: ${a.text}`)]
}
