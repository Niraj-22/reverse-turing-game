import { useState } from 'react'
import { Check, Copy, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useFocusOnMount, useReadAloud } from '@/hooks/useSpeech'
import { ApiError } from '@/lib/api'
import { shareText, type UiError } from '@/lib/game'
import { PLAYER, TILT } from '@/lib/players'
import type { GameResult, Letter } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ErrorNotice } from './ErrorNotice'
import { LetterBadge } from './LetterBadge'
import { Leaderboard } from './Leaderboard'
import { NameTag } from './NameTag'
import { ScoreTicker } from './ScoreTicker'
import { ScrambleText } from './ScrambleText'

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
      <div role="status" className="space-y-3 py-16">
        <h1 className="type-display text-6xl sm:text-7xl">Counting the votes...</h1>
        <p className="text-xl font-medium text-muted-foreground">The AIs are making up their minds.</p>
      </div>
    )
  }
  return <Verdict result={result} sample={sample} voice={voice} onPlayAgain={onPlayAgain} onNickname={onNickname} />
}

/** The one moment: name tags flip one by one (the human last), then the score counts up. */
const UNMASK_START = 0.9
const UNMASK_STEP = 0.5

const h2 = 'type-heading text-3xl sm:text-4xl'
const card = 'rounded-lg border-2 border-line bg-surface shadow-hard'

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
  const tally = UNMASK_START + order.length * UNMASK_STEP + 0.3

  return (
    <div className="space-y-10">
      <section className="space-y-6">
        <h1
          ref={heading} tabIndex={-1} data-testid="verdict"
          className={cn(
            'type-display inline-block animate-slap rounded-lg border-[3px] border-ink px-6 pt-3 pb-4 text-[clamp(4.5rem,24vw,9rem)] shadow-hard-lg',
            r.survived ? 'bg-paper text-ink' : 'bg-coral text-ink',
          )}
        >
          {r.survived ? 'Survived' : 'Caught'}
        </h1>
        <div className="flex items-center gap-4">
          <div aria-hidden="true" className="flex gap-2">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={cn('flex size-14 items-center justify-center rounded-full border-[3px] font-mono text-2xl font-bold', i < r.votes_against_you ? 'border-ink bg-coral text-ink' : 'border-line text-line')}
              >
                {i < r.votes_against_you ? '✕' : ''}
              </span>
            ))}
          </div>
          <p className="type-heading text-2xl sm:text-3xl">{r.votes_against_you} of 3 AIs voted for you</p>
        </div>
        <p className="text-lg font-medium text-muted-foreground">
          {r.survived ? 'The AIs could not pick you out.' : 'Two or more AIs picked you as the human.'}
        </p>
      </section>

      <section aria-labelledby="who" className="space-y-4">
        <h2 id="who" className={h2}>Who was who</h2>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
          {order.map((p, i) => {
            const flip = UNMASK_START + i * UNMASK_STEP
            return (
              <li key={p.letter}>
                <NameTag letter={p.letter} tilt={TILT[p.letter] * 0.6} flipAfter={flip} className="h-full">
                  <div className="flex items-center gap-2">
                    <span className="type-display font-mono text-5xl">{p.letter}</span>
                    <span className="text-sm font-bold">Player {p.letter}</span>
                  </div>
                  <p className="type-heading mt-2 text-2xl break-words">
                    <ScrambleText text={p.is_you ? 'You' : p.name} delay={flip + 0.5} />
                  </p>
                  <p className="mt-1 text-sm leading-snug font-medium">{p.is_you ? 'The only human here.' : p.style}</p>
                </NameTag>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="score" className="grid grid-cols-2 gap-4">
        <h2 id="score" className="sr-only">Your score</h2>
        <div className={cn(card, 'p-4')}>
          <p className="type-display text-7xl sm:text-8xl"><ScoreTicker value={r.score} delay={tally} /><span className="font-sans text-3xl font-bold tracking-normal text-muted-foreground">/100</span></p>
          <p className="mt-2 text-base font-semibold text-muted-foreground">Your score</p>
        </div>
        <div className={cn(card, 'p-4')}>
          <p className="type-display text-7xl sm:text-8xl"><ScoreTicker value={r.human_percent} delay={tally} /><span className="font-sans text-3xl font-bold tracking-normal text-muted-foreground">%</span></p>
          <p className="mt-2 text-base font-semibold text-muted-foreground">Human, as the AIs saw you. Lower is better.</p>
        </div>
      </section>

      <section aria-labelledby="votes" className="space-y-4">
        <h2 id="votes" className={h2}>How the AIs voted</h2>
        <ul className="grid gap-4 sm:grid-cols-3">
          {r.votes.map((v) => (
            <li key={v.judge} className={cn(card, 'flex flex-col gap-3 p-4')}>
              <div className="flex items-center gap-3">
                <LetterBadge letter={v.judge} />
                <p className={cn('min-w-0 text-lg font-bold break-words', PLAYER[v.judge].text)}>{name(v.judge)}</p>
              </div>
              <div className="text-base font-bold">
                <p className="text-muted-foreground">voted for</p>
                <p className="mt-1 flex items-center gap-2">
                  <LetterBadge letter={v.vote} size="sm" />
                  <span>Player {v.vote}</span>
                  {v.vote === you && <span className="rounded-full bg-paper px-2 py-px text-xs font-bold text-ink">you</span>}
                </p>
              </div>
              <div className={cn('relative mt-1 rounded-lg border-2 border-ink px-4 py-3 text-base leading-relaxed font-medium break-words', PLAYER[v.judge].solidInk)}>
                <span aria-hidden="true" className={cn('absolute -top-[9px] left-5 block size-4 rotate-45 border-t-2 border-l-2 border-ink', PLAYER[v.judge].solid)} />
                <span className="relative">{v.reason}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="rounds" className="space-y-4">
        <h2 id="rounds" className={h2}>Round by round</h2>
        <ol className="space-y-3">
          {r.rounds.map((rv) => (
            <li key={rv.round} className={cn(card, 'flex items-start gap-4 p-4 text-base')}>
              <span aria-hidden="true" className="type-display w-9 shrink-0 text-5xl text-muted-foreground">{rv.round}</span>
              <div className="min-w-0 flex-1">
                <p className="text-lg leading-snug font-bold"><span className="sr-only">{rv.round}. </span>{rv.question}</p>
                <p className="mt-1 break-words text-muted-foreground">You said: {rv.answers.find((a) => a.letter === you)?.text}</p>
              </div>
              <p className="shrink-0 font-mono text-lg font-bold">{rv.suspicion[you]}%</p>
            </li>
          ))}
        </ol>
      </section>

      {sample ? (
        <p className="rounded-lg border-2 border-dashed border-line p-4 text-muted-foreground">This was a sample game, so nothing was saved. Play for real to get on the leaderboard.</p>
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
      <p role="status" className="rounded-lg border-2 border-ink bg-paper p-4 text-lg text-ink shadow-hard">
        Saved as <strong>{r.nickname}</strong>{r.rank ? <>. Rank <span className="font-mono font-bold">#{r.rank}</span>.</> : '.'}
      </p>
    )
  }
  return (
    <form
      className={cn(card, 'space-y-3 p-4')}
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
      <label htmlFor="nick" className="type-heading block text-2xl">Add your score to the leaderboard</label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="nick" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16} autoComplete="nickname"
          aria-describedby="nick-help" aria-invalid={!!msg}
          className="h-12 min-w-0 flex-1 rounded-md border-2 border-field bg-ink px-3 text-lg font-medium outline-none focus-visible:border-paper aria-invalid:border-coral"
        />
        <Button type="submit" disabled={saving || nick.trim().length < 2}>Save nickname</Button>
      </div>
      <p id="nick-help" className="text-sm text-muted-foreground">2 to 16 characters: letters, digits, spaces, _ - .</p>
      {msg && <p role="alert" className="text-base font-bold text-coral">{msg}</p>}
    </form>
  )
}

function Actions({ result, onPlayAgain, sample }: { result: GameResult; onPlayAgain: () => void; sample: boolean }) {
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle')
  const text = shareText(result, window.location.origin)
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-4 sm:flex-row">
        <Button size="lg" onClick={onPlayAgain}>
          <RotateCcw /> {sample ? 'Play for real' : 'Play again'}
        </Button>
        <Button
          size="lg" variant="outline"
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
          <textarea readOnly value={text} rows={3} onFocus={(e) => e.currentTarget.select()} className="mt-1 block w-full rounded-md border-2 border-line bg-surface p-2 text-foreground" />
        </label>
      )}
    </div>
  )
}
