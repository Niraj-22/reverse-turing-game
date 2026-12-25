import { useEffect, useReducer, useRef, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ErrorNotice } from '@/components/ErrorNotice'
import { FinalScreen } from '@/components/FinalScreen'
import { Lobby } from '@/components/Lobby'
import { RevealScreen } from '@/components/RevealScreen'
import { RoundScreen } from '@/components/RoundScreen'
import { Starting } from '@/components/Starting'
import { speechSupported } from '@/hooks/useSpeech'
import { api, ApiError } from '@/lib/api'
import { initialState, reducer, type UiError } from '@/lib/game'
import { GAME_KEY, REVEAL_KEY, store, VOICE_KEY } from '@/lib/storage'
import type { Demo } from '@/lib/types'
import demoJson from '@/demo.json'

const demo = demoJson as unknown as Demo

const toUi = (e: unknown, kind: UiError['kind']): UiError =>
  e instanceof ApiError
    ? { kind, status: e.status, code: e.code, message: e.message, retryAfter: e.retryAfter }
    : { kind, status: 0, code: 'network', message: 'Something went wrong. Try again.' }

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState)
  const [voice, setVoiceState] = useState(() => store.get(VOICE_KEY) === '1')
  const [bootTry, setBootTry] = useState(0)
  const supported = speechSupported()
  const setVoice = (on: boolean) => {
    setVoiceState(on)
    store.set(VOICE_KEY, on ? '1' : '0')
  }

  // Pick up where the visitor left off: the id in localStorage says which game, the server says where it is.
  const resume = (id: string) =>
    api
      .getGame(id)
      .then((game) => {
        const last = game.history[game.history.length - 1]
        dispatch({ type: 'resumed', game, now: Date.now(), viewingReveal: !!last && store.get(REVEAL_KEY) === `${id}:${last.round}` })
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 404) {
          store.remove(GAME_KEY)
          store.remove(REVEAL_KEY)
          dispatch({ type: 'no_game' })
        } else {
          dispatch({ type: 'failed', error: toUi(e, 'resume') })
        }
      })

  useEffect(() => {
    const id = store.get(GAME_KEY)
    if (!id) dispatch({ type: 'no_game' })
    else void resume(id)
    // Runs on load and when "Try again" is pressed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bootTry])

  // Remember that the visitor is reading a reveal, so a refresh brings them back to it.
  useEffect(() => {
    if (state.sample || !state.gameId) return
    if (state.phase === 'reveal' && state.reveal) store.set(REVEAL_KEY, `${state.gameId}:${state.reveal.round}`)
    else if (state.phase !== 'boot') store.remove(REVEAL_KEY)
  }, [state.phase, state.reveal, state.gameId, state.sample])

  // The final screen needs the result from the server.
  const { phase, result, error, sample, gameId } = state
  useEffect(() => {
    if (phase !== 'final' || result || sample || error || !gameId) return
    let alive = true
    api
      .result(gameId)
      .then((r) => alive && dispatch({ type: 'result_loaded', result: r }))
      .catch((e) => alive && dispatch({ type: 'failed', error: toUi(e, 'result') }))
    return () => {
      alive = false
    }
  }, [phase, result, sample, error, gameId])

  // Rounds 2 and 3 start their clock here, once the visitor is looking at the question.
  const clockPending = phase === 'round' && !sample && !!gameId && state.endsAt === 0
  useEffect(() => {
    if (!clockPending || !gameId) return
    let alive = true
    const fallback = state.duration
    api
      .startRound(gameId)
      .catch(() => ({ seconds_left: fallback }))
      .then((r) => alive && dispatch({ type: 'round_started', seconds: r.seconds_left, now: Date.now() }))
    return () => {
      alive = false
    }
  }, [clockPending, gameId, state.round, state.duration])

  const start = async () => {
    dispatch({ type: 'start_requested' })
    try {
      const game = await api.createGame()
      store.set(GAME_KEY, game.game_id)
      dispatch({ type: 'started', game, now: Date.now() })
    } catch (e) {
      dispatch({ type: 'failed', error: toUi(e, 'start') })
    }
  }

  const submitting = useRef(false)
  const submit = async (text: string) => {
    if (!state.gameId || submitting.current) return
    submitting.current = true
    dispatch({ type: 'submit_requested' })
    try {
      const res = await api.answer(state.gameId, text, state.round)
      dispatch({ type: 'answered', res, now: Date.now() })
    } catch (e) {
      // Out of step with the server (a round ahead, or the game is over): ask it where we are.
      if (e instanceof ApiError && e.status === 409) await resume(state.gameId)
      else dispatch({ type: 'failed', error: toUi(e, 'answer') })
    } finally {
      submitting.current = false
    }
  }

  const playSample = () => dispatch({ type: 'sample_started', demo })
  const playAgain = () => {
    store.remove(GAME_KEY)
    store.remove(REVEAL_KEY)
    dispatch({ type: 'reset' })
  }
  const saveNickname = async (nickname: string) => {
    if (!state.gameId) return
    const res = await api.nickname(state.gameId, nickname)
    dispatch({ type: 'nicknamed', nickname: res.nickname, rank: res.rank })
  }

  return (
    <div className="relative min-h-dvh">
      <div className="relative mx-auto w-full max-w-2xl px-4 pt-4 pb-16">
        <div className="mb-6 flex min-h-11 items-center justify-between">
          <span className="flex items-center gap-2 text-lg font-bold type-heading">
            <span aria-hidden="true" className="grid size-6 grid-cols-2 gap-0.5">
              <span className="rounded-full bg-player-a" /><span className="rounded-full bg-player-b" />
              <span className="rounded-full bg-player-c" /><span className="rounded-full bg-player-d" />
            </span>
            Reverse Turing
          </span>
          {state.sample && <Badge variant="accent">Sample game</Badge>}
        </div>
        <main>
          {state.phase === 'boot' &&
            (state.error ? (
              <div className="space-y-3 py-6">
                <ErrorNotice error={state.error} />
                <div className="flex gap-3">
                  <Button onClick={() => { dispatch({ type: 'dismiss_error' }); setBootTry((n) => n + 1) }}>Try again</Button>
                  <Button variant="outline" onClick={playAgain}>Start over</Button>
                </div>
              </div>
            ) : (
              <p role="status" className="py-16 text-center text-xl font-medium text-muted-foreground">Finding your game...</p>
            ))}
          {state.phase === 'lobby' && (
            <Lobby error={state.error} onStart={start} onSample={playSample} voice={voice} voiceSupported={supported} onVoice={setVoice} />
          )}
          {state.phase === 'starting' && <Starting />}
          {state.phase === 'round' && state.gameId && state.letter && (
            <RoundScreen
              key={`${state.gameId}-${state.round}`}
              gameId={state.gameId} letter={state.letter} round={state.round} rounds={state.rounds} question={state.question}
              endsAt={state.endsAt} duration={state.duration} busy={state.busy} error={state.error}
              onSubmit={submit} onSample={playSample}
            />
          )}
          {state.phase === 'reveal' && state.reveal && state.letter && (
            <RevealScreen
              key={state.reveal.round}
              view={state.reveal} rounds={state.rounds} you={state.letter} finished={state.finished}
              nextEndsAt={state.sample ? null : (state.next?.endsAt ?? null)} voice={voice}
              onNext={() => dispatch({ type: state.finished ? 'verdict_requested' : 'continue' })}
            />
          )}
          {state.phase === 'final' && (
            <FinalScreen
              result={state.result} error={state.error} sample={state.sample} voice={voice}
              onRetry={() => dispatch({ type: 'verdict_requested' })} onPlayAgain={playAgain}
              onNickname={state.sample ? undefined : saveNickname}
            />
          )}
        </main>
        <footer className="mt-12 border-t border-line pt-5 text-sm text-muted-foreground">
          Built by{' '}
          <a
            href="https://niraj-chordia.vercel.app/"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-foreground underline underline-offset-4 hover:text-coral"
          >
            Niraj Chordia
          </a>
        </footer>
      </div>
    </div>
  )
}
