import { ArrowRight, Gavel } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useFocusOnMount, useReadAloud } from '@/hooks/useSpeech'
import { revealLines } from '@/lib/game'
import { PLAYER } from '@/lib/players'
import { LETTERS, type Letter, type RoundView } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ChatBubble, TypingBubble } from './ChatBubble'
import { HostMessage } from './HostMessage'
import { LedMeter } from './LedMeter'
import { LetterBadge } from './LetterBadge'
import { RoundNumeral } from './RoundNumeral'

/** Typing dots first, then each answer lands as a bubble, one every 450 ms. The meters light after the last one. */
const TYPING = 0.6
const BUBBLE_STEP = 0.45
const METER_START = TYPING + LETTERS.length * BUBBLE_STEP + 0.2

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
    <div className="space-y-8">
      <div>
        <RoundNumeral round={view.round} rounds={rounds} suffix=": answers" heading={heading} />
        <HostMessage>{view.question}</HostMessage>
      </div>
      <p className="sr-only" aria-live="polite">
        Answers revealed. The AIs rate you {mine} percent likely to be the human.
      </p>

      <ul className="space-y-4" aria-label="Answers">
        {view.answers.map((a, i) => {
          const none = a.text === '(no answer)'
          const arrives = `${TYPING + i * BUBBLE_STEP}s`
          return (
            <li key={a.letter} className="grid">
              <TypingBubble letter={a.letter} className="col-start-1 row-start-1 animate-type-out" style={{ animationDelay: arrives }} />
              <ChatBubble
                letter={a.letter} label={`Player ${a.letter}`} you={a.letter === you} muted={none}
                className="col-start-1 row-start-1 animate-bubble-in" style={{ animationDelay: arrives }}
              >
                {a.text}
              </ChatBubble>
            </li>
          )
        })}
      </ul>

      <section aria-labelledby="sus" className="space-y-4 rounded-lg border-2 border-line bg-surface p-4 shadow-hard">
        <div>
          <h2 id="sus" className="type-heading text-3xl">How human each player sounded</h2>
          <p className="mt-1 text-base text-muted-foreground">Average of the AI ratings. Lower is better for you.</p>
        </div>
        <ul className="space-y-3">
          {LETTERS.map((l, i) => (
            <li key={l} className="grid grid-cols-[2rem_1fr] items-center gap-3" aria-label={`Player ${l}${l === you ? ' (you)' : ''}: ${view.suspicion[l]} percent`}>
              <LetterBadge letter={l} size="sm" />
              <LedMeter letter={l} value={view.suspicion[l]} delay={METER_START + i * 0.25} highlight={l === you} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="why" className="animate-bubble-in space-y-3" style={{ animationDelay: `${METER_START + 1.3}s` }}>
        <h2 id="why" className="type-heading text-3xl">What the AIs noticed</h2>
        <ul className="space-y-3">
          {view.reasons.map((r) => (
            <li key={r.judge} className="flex gap-3 text-base leading-relaxed">
              <span className={cn('shrink-0 font-bold', PLAYER[r.judge].text)}>Player {r.judge}:</span>
              <span className="min-w-0 break-words">{r.reason}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 border-t-2 border-line bg-ink px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
        <Button size="lg" className="w-full sm:w-auto" onClick={onNext}>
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
