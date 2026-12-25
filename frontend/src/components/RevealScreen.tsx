import { ArrowRight, Gavel } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useFocusOnMount, useReadAloud } from '@/hooks/useSpeech'
import { revealLines } from '@/lib/game'
import { PLAYER } from '@/lib/players'
import { LETTERS, type Letter, type RoundView } from '@/lib/types'
import { cn } from '@/lib/utils'
import { LetterBadge } from './LetterBadge'

const BUBBLE_STEP = 0.5
const METER_START = LETTERS.length * BUBBLE_STEP + 0.2

interface Props {
  view: RoundView
  rounds: number
  you: Letter
  finished: boolean
  /** Set in live games (not the sample), where the next round waits for the visitor. */
  nextEndsAt: number | null
  voice: boolean
  onNext: () => void
}

export function RevealScreen({ view, rounds, you, finished, nextEndsAt, voice, onNext }: Props) {
  const heading = useFocusOnMount<HTMLHeadingElement>()
  useReadAloud(voice, revealLines(view), `${view.round}`)
  const mine = view.suspicion[you]

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 ref={heading} tabIndex={-1} className="font-mono text-lg font-bold">
          Round {view.round} of {rounds}: answers
        </h1>
        <p className="text-xl leading-snug font-semibold text-muted-foreground">{view.question}</p>
      </div>
      <p className="sr-only" aria-live="polite">
        Answers revealed. The AIs rate you {mine} percent likely to be the human.
      </p>

      <ul className="space-y-4" aria-label="Answers">
        {view.answers.map((a, i) => {
          const p = PLAYER[a.letter]
          const none = a.text === '(no answer)'
          return (
            <li key={a.letter} className="flex animate-reveal gap-3" style={{ animationDelay: `${i * BUBBLE_STEP}s` }}>
              <LetterBadge letter={a.letter} />
              <div className="min-w-0 flex-1">
                <p className="mb-1 flex items-center gap-2 font-mono text-xs">
                  <span className={p.text}>Player {a.letter}</span>
                  {a.letter === you && <span className="rounded bg-white/10 px-1.5 py-0.5 text-muted-foreground">you</span>}
                </p>
                <p className={cn('rounded-2xl rounded-tl-sm border px-4 py-3 text-[15px] leading-relaxed break-words whitespace-pre-wrap', p.border, p.tint, none && 'text-muted-foreground italic')}>
                  {a.text}
                </p>
              </div>
            </li>
          )
        })}
      </ul>

      <section aria-labelledby="sus" className="space-y-3 rounded-2xl border bg-card/60 p-4">
        <div>
          <h2 id="sus" className="font-bold">How human each player sounded</h2>
          <p className="text-sm text-muted-foreground">Average of the AI ratings. Lower is better for you.</p>
        </div>
        <ul className="space-y-3">
          {LETTERS.map((l, i) => (
            <li key={l} className="grid grid-cols-[2rem_1fr_3.25rem] items-center gap-3" aria-label={`Player ${l}${l === you ? ' (you)' : ''}: ${view.suspicion[l]} percent`}>
              <LetterBadge letter={l} size="sm" />
              <div className="h-3 overflow-hidden rounded-full bg-white/10">
                <div
                  className={cn('h-full animate-meter rounded-full', PLAYER[l].solid)}
                  style={{ ['--w' as string]: `${view.suspicion[l]}%`, width: `${view.suspicion[l]}%`, animationDelay: `${METER_START + i * 0.15}s` }}
                />
              </div>
              <span className={cn('text-right font-mono text-sm font-bold tabular-nums', l === you && 'text-primary')}>{view.suspicion[l]}%</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="why" className="animate-reveal space-y-3" style={{ animationDelay: `${METER_START + 0.9}s` }}>
        <h2 id="why" className="font-bold">What the AIs noticed</h2>
        <ul className="space-y-2">
          {view.reasons.map((r) => (
            <li key={r.judge} className="flex gap-3 text-[15px] leading-relaxed">
              <span className={cn('shrink-0 font-mono font-bold', PLAYER[r.judge].text)}>Player {r.judge}:</span>
              <span className="min-w-0 break-words">{r.reason}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 border-t border-border/60 bg-background/95 px-4 py-3 backdrop-blur sm:flex-row sm:items-center">
        <Button size="lg" className="min-h-12 w-full sm:w-auto" onClick={onNext}>
          {finished ? <Gavel /> : <ArrowRight />}
          {finished ? 'See the verdict' : 'Next round'}
        </Button>
        {!finished && nextEndsAt !== null && (
          <p className="text-sm text-muted-foreground">Take your time. The next round's 45 seconds start when you press the button.</p>
        )}
      </div>
    </div>
  )
}
