import { useEffect, useRef, useState } from 'react'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCountdown } from '@/hooks/useCountdown'
import { useFocusOnMount } from '@/hooks/useSpeech'
import type { UiError } from '@/lib/game'
import { PLAYER } from '@/lib/players'
import { store } from '@/lib/storage'
import { LETTERS, type Letter } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ChatBubble, TypingBubble } from './ChatBubble'
import { ErrorNotice } from './ErrorNotice'
import { HostMessage } from './HostMessage'
import { LetterBadge } from './LetterBadge'
import { RoundNumeral } from './RoundNumeral'
import { Stopwatch } from './Stopwatch'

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
  const urgent = !waiting && left <= 10

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <RoundNumeral round={round} rounds={rounds} heading={heading} />
        <p className={cn('mb-1 inline-flex items-center gap-2 rounded-full border-2 border-ink py-1 pr-4 pl-1 text-base font-bold shadow-hard-sm', p.solidInk)}>
          <LetterBadge letter={letter} size="sm" className="bg-ink text-paper" /> You are Player {letter}
        </p>
      </div>

      <Stopwatch left={left} duration={duration} />
      <p className="sr-only" aria-live="polite">{announce}</p>

      <HostMessage>{question}</HostMessage>

      {error && !busy && <ErrorNotice error={error} onRetry={send} onSample={onSample} />}

      {busy ? (
        <div role="status" className="space-y-4 pt-2">
          <p className="text-lg font-bold">The other players are answering...</p>
          <ChatBubble letter={letter} label="You" you>{text || '(empty)'}</ChatBubble>
          {LETTERS.filter((l) => l !== letter).map((l) => (
            <TypingBubble key={l} letter={l} />
          ))}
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
          <div className="border-beam" data-off={waiting || locked} data-urgent={urgent}>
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
              className="block min-h-36 w-full resize-none rounded-lg border-2 border-field bg-surface p-4 text-lg leading-relaxed font-medium outline-none placeholder:text-muted-foreground focus-visible:border-paper read-only:opacity-70"
            />
          </div>
          <div className="sticky bottom-0 z-10 -mx-4 flex items-center gap-3 border-t-2 border-line bg-ink px-4 py-3">
            <span className={cn('font-mono text-sm font-bold tabular-nums', text.length > 260 ? 'text-coral' : 'text-muted-foreground')} aria-label={`${text.length} of ${MAX_CHARS} characters`}>
              {text.length}/{MAX_CHARS}
            </span>
            <span className="hidden text-sm text-muted-foreground sm:inline">Ctrl+Enter sends</span>
            <Button type="submit" size="lg" className="ml-auto px-8" disabled={!canSend}>
              <Send /> Submit answer
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
