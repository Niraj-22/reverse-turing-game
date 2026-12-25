// The shapes in docs/api.md.
export type Letter = 'A' | 'B' | 'C' | 'D'
export const LETTERS: readonly Letter[] = ['A', 'B', 'C', 'D']

export interface Answer { letter: Letter; text: string }
export interface Reason { judge: Letter; reason: string }
export type Suspicion = Record<Letter, number>
export interface RoundView { round: number; question: string; answers: Answer[]; suspicion: Suspicion; reasons: Reason[] }
export interface Next { round: number; question: string; seconds_left: number; duration: number }

export interface CreatedGame {
  game_id: string
  player_letter: Letter
  round: number
  rounds: number
  question: string
  seconds_left: number
  duration: number
  day: string
}

export interface GameSnapshot {
  game_id: string
  status: 'playing' | 'finished'
  player_letter: Letter
  round: number
  rounds: number
  question: string | null
  seconds_left: number
  /** False until the clock for rounds 2 and 3 has been started with /start. */
  started?: boolean
  duration: number
  history: RoundView[]
  nickname: string | null
}

export interface AnswerResponse {
  round: number
  answers: Answer[]
  suspicion: Suspicion
  reasons: Reason[]
  finished: boolean
  next: Next | null
  timed_out: boolean
}

export interface Vote { judge: Letter; vote: Letter; reason: string }
export interface PlayerInfo { letter: Letter; name: string; style: string; is_you: boolean }

export interface GameResult {
  game_id: string
  survived: boolean
  player_letter: Letter
  votes: Vote[]
  votes_against_you: number
  players: PlayerInfo[]
  score: number
  human_percent: number
  rounds: RoundView[]
  nickname: string | null
  rank: number | null
}

export interface LeaderRow { rank: number; nickname: string; score: number; survived: boolean }
export interface Leaderboard { day: string; today: LeaderRow[]; all_time: LeaderRow[] }

/** The bundled sample game (src/demo.json). */
export interface Demo { player_letter: Letter; rounds: RoundView[]; result: GameResult }
