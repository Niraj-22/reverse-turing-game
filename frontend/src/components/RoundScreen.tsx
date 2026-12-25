import { useEffect, useRef, useState } from 'react'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCountdown } from '@/hooks/useCountdown'
import { useFocusOnMount } from '@/hooks/useSpeech'
import type { UiError } from '@/lib/game'
import { PLAYER } from '@/lib/players'
import { store } from '@/lib/storage'
import type { Letter } from '@/lib/types'
import { cn } from '@/lib/utils'
import { CountdownRing } from './CountdownRing'
import { ErrorNotice } from './ErrorNotice'
import { LetterBadge } from './LetterBadge'
import { WaitingLineup } from './Lineup'

export const MAX_CHARS = 280

interface Props {
  gameId: string
  letter: Letter
  round: number
  rounds: number
  question: string
  endsAt: number
  duration: number
  busy: boolean
  error: UiError | null
  onSubmit: (text: string) => void
  onSample: () => void
}

export function RoundScreen({ gameId, letter, round, rounds, question, endsAt, duration, busy, error, onSubmit, onSample }: Props) {
  const draftKey = `rtg.draft.${gameId}.${round}`
  const [text, setText] = useState(() => store.get(draftKey) ?? '')
  const textRef = useRef(text)
  const sent = useRef(false)
  const heading = useFocusOnMount<HTMLHeadingElement>()
  const [announce, setAnnounce] = useState('')

  const send = () => {
    sent.current = true
    onSubmit(textRef.current)
  }
  // At 0 the answer goes in as it is, even if it is empty (the server records "(no answer)").
  const waiting = endsAt <= 0 // the server has not started this round's clock yet
  const counted = useCountdown(endsAt, true, () => {
    if (!sent.current) send()
  })
  const left = waiting ? duration : counted
  const expired = !waiting && left === 0
  const locked = busy || expired

  useEffect(() => {
    if (left === 30 || left === 10) setAnnounce(`${left} seconds left`)
    if (left === 0) setAnnounce('Time is up')
  }, [left])

  const change = (value: string) => {
    const v = value.slice(0, MAX_CHARS)
    setText(v)
    textRef.current = v
    store.set(draftKey, v)
  }
  const canSend = !locked && text.trim().length > 0
  const p = PLAYER[letter]

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <CountdownRing left={left} duration={duration} />
        <div className="min-w-0 flex-1 space-y-2">
          <h1 ref={heading} tabIndex={-1} className="font-mono text-lg font-bold">
            Round {round} of {rounds}
          </h1>
          <p className={cn('inline-flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-semibold', p.border, p.tint)}>
            <LetterBadge letter={letter} size="sm" /> You are Player {letter}
          </p>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{announce}</p>

      <p className="text-2xl leading-snug font-bold text-balance sm:text-3xl">{question}</p>

      {error && !busy && <ErrorNotice error={error} onRetry={send} onSample={onSample} />}

      {busy ? (
        <div role="status" className="space-y-4 rounded-2xl border bg-card/60 p-4">
          <p className="font-semibold">The other players are answering...</p>
          <WaitingLineup you={letter} />
          <p className="rounded-lg bg-white/5 px-3 py-2 text-[15px] break-words text-muted-foreground">Your answer: {text || '(empty)'}</p>
        </div>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (canSend) send()
          }}
        >
          <label htmlFor="answer" className="sr-only">Your answer</label>
          <textarea
            id="answer"
            value={text}
            readOnly={locked}
            maxLength={MAX_CHARS}
            rows={4}
            placeholder="Type like a person. Or like an AI. Your call."
            onChange={(e) => change(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && canSend) {
                e.preventDefault()
                send()
              }
            }}
            className="block min-h-32 w-full resize-none rounded-xl border border-input bg-card p-3 text-base leading-relaxed outline-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/40 read-only:opacity-70"
          />
          <div className="sticky bottom-0 z-10 -mx-4 flex items-center gap-3 border-t border-border/60 bg-background/95 px-4 py-3 backdrop-blur">
            <span className={cn('font-mono text-sm tabular-nums', text.length > 260 ? 'text-destructive' : 'text-muted-foreground')} aria-label={`${text.length} of ${MAX_CHARS} characters`}>
              {text.length}/{MAX_CHARS}
            </span>
            <span className="hidden text-sm text-muted-foreground sm:inline">Ctrl+Enter sends</span>
            <Button type="submit" size="lg" className="ml-auto min-h-12 px-8" disabled={!canSend}>
              <Send /> Submit answer
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
