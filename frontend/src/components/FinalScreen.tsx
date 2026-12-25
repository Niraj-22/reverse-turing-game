import { useState } from 'react'
import { Check, Copy, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useFocusOnMount, useReadAloud } from '@/hooks/useSpeech'
import { ApiError } from '@/lib/api'
import { shareText, type UiError } from '@/lib/game'
import { PLAYER } from '@/lib/players'
import type { GameResult, Letter } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ErrorNotice } from './ErrorNotice'
import { LetterBadge } from './LetterBadge'
import { Leaderboard } from './Leaderboard'

interface Props {
  result: GameResult | null
  error: UiError | null
  sample: boolean
  voice: boolean
  onRetry: () => void
  onPlayAgain: () => void
  onNickname?: (nickname: string) => Promise<void>
}

export function FinalScreen({ result, error, sample, voice, onRetry, onPlayAgain, onNickname }: Props) {
  if (!result) {
    return error ? (
      <div className="space-y-4 py-6">
        <ErrorNotice error={error} onRetry={onRetry} />
      </div>
    ) : (
      <div role="status" className="space-y-3 py-16 text-center">
        <h1 className="text-3xl font-extrabold">Counting the votes...</h1>
        <p className="text-muted-foreground">The AIs are making up their minds.</p>
      </div>
    )
  }
  return <Verdict result={result} sample={sample} voice={voice} onPlayAgain={onPlayAgain} onNickname={onNickname} />
}

const UNMASK_START = 0.9
const UNMASK_STEP = 0.5

function Verdict({ result: r, sample, voice, onPlayAgain, onNickname }: Omit<Props, 'result' | 'error' | 'onRetry'> & { result: GameResult }) {
  const heading = useFocusOnMount<HTMLHeadingElement>()
  const you = r.player_letter
  const name = (l: Letter) => r.players.find((p) => p.letter === l)?.name ?? `Player ${l}`
  useReadAloud(
    voice,
    [r.survived ? 'The AIs could not pick you out. You survived.' : 'The AIs caught you.', `Your score is ${r.score}. They found you ${r.human_percent} percent human.`],
    r.game_id,
  )
  // The AIs are unmasked first and the human last.
  const order = [...r.players].sort((a, b) => Number(a.is_you) - Number(b.is_you))

  return (
    <div className="space-y-8">
      <section className="space-y-2 text-center sm:text-left">
        <p className="font-mono text-sm text-muted-foreground">{r.votes_against_you} of 3 AIs voted for you</p>
        <h1
          ref={heading} tabIndex={-1} data-testid="verdict"
          className={cn('animate-stamp text-6xl font-black tracking-tight sm:text-7xl', r.survived ? 'text-primary' : 'text-destructive')}
        >
          {r.survived ? 'Survived' : 'Caught'}
        </h1>
        <p className="text-lg text-muted-foreground">
          {r.survived ? 'The AIs could not pick you out.' : 'Two or more AIs picked you as the human.'}
        </p>
      </section>

      <section aria-labelledby="who" className="space-y-3">
        <h2 id="who" className="font-bold">Who was who</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {order.map((p, i) => {
            const delay = `${UNMASK_START + i * UNMASK_STEP}s`
            return (
              <li
                key={p.letter}
                className={cn('relative flex min-h-36 flex-col gap-2 overflow-hidden rounded-xl border bg-card p-3', PLAYER[p.letter].border, p.is_you && 'animate-glow ring-1 ring-primary')}
                style={p.is_you ? { animationDelay: delay } : undefined}
              >
                <div className="flex items-center gap-2">
                  <LetterBadge letter={p.letter} size="sm" />
                  <span className={cn('font-mono text-xs', PLAYER[p.letter].text)}>Player {p.letter}</span>
                </div>
                <div className="animate-unmask-in" style={{ animationDelay: delay }}>
                  <p className={cn('font-bold', p.is_you && 'text-primary')}>{p.is_you ? 'You' : p.name}</p>
                  <p className="text-sm leading-snug text-muted-foreground">{p.is_you ? 'The only human here.' : p.style}</p>
                </div>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex animate-unmask-out items-center justify-center bg-card font-mono text-4xl font-bold text-muted-foreground" style={{ animationDelay: delay, backgroundImage: 'repeating-linear-gradient(135deg, transparent 0 8px, oklch(1 0 0 / 0.05) 8px 9px)' }}>
                  ?
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="score" className="grid grid-cols-2 gap-3">
        <h2 id="score" className="sr-only">Your score</h2>
        <div className="rounded-xl border bg-card/60 p-4">
          <p className="font-mono text-5xl font-bold text-primary tabular-nums">{r.score}<span className="text-xl text-muted-foreground">/100</span></p>
          <p className="mt-1 text-sm text-muted-foreground">Your score</p>
        </div>
        <div className="rounded-xl border bg-card/60 p-4">
          <p className="font-mono text-5xl font-bold tabular-nums">{r.human_percent}<span className="text-xl text-muted-foreground">%</span></p>
          <p className="mt-1 text-sm text-muted-foreground">Human, as the AIs saw you. Lower is better.</p>
        </div>
      </section>

      <section aria-labelledby="votes" className="space-y-3">
        <h2 id="votes" className="font-bold">How the AIs voted</h2>
        <ul className="space-y-2">
          {r.votes.map((v) => (
            <li key={v.judge} className="rounded-xl border bg-card/60 p-3 text-[15px] leading-relaxed">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={cn('font-mono font-bold', PLAYER[v.judge].text)}>{name(v.judge)}</span>
                <span className="text-muted-foreground">voted for</span>
                <span className={cn('font-mono font-bold', PLAYER[v.vote].text)}>Player {v.vote}{v.vote === you ? ' (you)' : ''}</span>
              </p>
              <p className="mt-1 break-words text-muted-foreground">{v.reason}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="rounds" className="space-y-3">
        <h2 id="rounds" className="font-bold">Round by round</h2>
        <ol className="space-y-2">
          {r.rounds.map((rv) => (
            <li key={rv.round} className="rounded-xl border bg-card/60 p-3 text-[15px]">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold">{rv.round}. {rv.question}</p>
                <p className="shrink-0 font-mono text-sm text-muted-foreground">{rv.suspicion[you]}%</p>
              </div>
              <p className="mt-1 break-words text-muted-foreground">You said: {rv.answers.find((a) => a.letter === you)?.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {sample ? (
        <p className="rounded-xl border border-dashed p-4 text-muted-foreground">This was a sample game, so nothing was saved. Play for real to get on the leaderboard.</p>
      ) : (
        onNickname && <NicknameForm result={r} onNickname={onNickname} />
      )}

      {!sample && <Leaderboard key={r.nickname ?? 'anon'} title="Leaderboard" tabs mine={r.nickname ? { nickname: r.nickname, score: r.score } : null} />}

      <Actions result={r} onPlayAgain={onPlayAgain} sample={sample} />
    </div>
  )
}

function NicknameForm({ result: r, onNickname }: { result: GameResult; onNickname: (n: string) => Promise<void> }) {
  const [nick, setNick] = useState('')
  const [msg, setMsg] = useState('')
  const [saving, setSaving] = useState(false)
  if (r.nickname) {
    return (
      <p role="status" className="rounded-xl border border-primary/40 bg-primary/10 p-4">
        Saved as <strong>{r.nickname}</strong>{r.rank ? <>. Rank <span className="font-mono font-bold">#{r.rank}</span>.</> : '.'}
      </p>
    )
  }
  return (
    <form
      className="space-y-2 rounded-xl border bg-card/60 p-4"
      onSubmit={async (e) => {
        e.preventDefault()
        setSaving(true)
        setMsg('')
        try {
          await onNickname(nick.trim())
        } catch (err) {
          setMsg(err instanceof ApiError ? err.message : 'Could not save your nickname. Try again.')
        } finally {
          setSaving(false)
        }
      }}
    >
      <label htmlFor="nick" className="block font-bold">Add your score to the leaderboard</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="nick" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16} autoComplete="nickname"
          aria-describedby="nick-help" aria-invalid={!!msg}
          className="min-h-11 flex-1 rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/40"
        />
        <Button type="submit" className="min-h-11" disabled={saving || nick.trim().length < 2}>Save nickname</Button>
      </div>
      <p id="nick-help" className="text-sm text-muted-foreground">2 to 16 characters: letters, digits, spaces, _ - .</p>
      {msg && <p role="alert" className="text-sm font-semibold text-destructive">{msg}</p>}
    </form>
  )
}

function Actions({ result, onPlayAgain, sample }: { result: GameResult; onPlayAgain: () => void; sample: boolean }) {
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle')
  const text = shareText(result, window.location.origin)
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button size="lg" className="min-h-12" onClick={onPlayAgain}>
          <RotateCcw /> {sample ? 'Play for real' : 'Play again'}
        </Button>
        <Button
          size="lg" variant="outline" className="min-h-12"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text)
              setCopy('done')
              setTimeout(() => setCopy('idle'), 2500)
            } catch {
              setCopy('failed')
            }
          }}
        >
          {copy === 'done' ? <Check /> : <Copy />} {copy === 'done' ? 'Copied' : 'Copy share text'}
        </Button>
      </div>
      <p className="sr-only" aria-live="polite">{copy === 'done' ? 'Share text copied' : ''}</p>
      {copy === 'failed' && (
        <label className="block text-sm text-muted-foreground">
          Copying is blocked here. Select and copy this instead:
          <textarea readOnly value={text} rows={3} onFocus={(e) => e.currentTarget.select()} className="mt-1 block w-full rounded-lg border border-input bg-card p-2 text-foreground" />
        </label>
      )}
    </div>
  )
}
