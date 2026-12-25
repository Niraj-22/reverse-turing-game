import { Eye, Play, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useFocusOnMount } from '@/hooks/useSpeech'
import type { UiError } from '@/lib/game'
import { TILT } from '@/lib/players'
import { LETTERS } from '@/lib/types'
import { ErrorNotice } from './ErrorNotice'
import { Leaderboard } from './Leaderboard'
import { NameTag } from './NameTag'

const STEPS = [
  ['Answer.', 'Three rounds, one question each, 45 seconds on the clock.'],
  ['Read the room.', 'All four answers appear together. Each AI says who it thinks is the human, and why.'],
  ['Survive the vote.', 'After round 3 the AIs vote. Get fewer than two votes against you and you win.'],
]

interface Props {
  error: UiError | null
  onStart: () => void
  onSample: () => void
  voice: boolean
  voiceSupported: boolean
  onVoice: (on: boolean) => void
}

export function Lobby({ error, onStart, onSample, voice, voiceSupported, onVoice }: Props) {
  const heading = useFocusOnMount<HTMLHeadingElement>()
  return (
    <div className="space-y-10">
      <header className="space-y-4 pt-2">
        <h1 ref={heading} tabIndex={-1} className="type-display text-[clamp(4.25rem,22vw,9rem)]">
          Reverse Turing
        </h1>
        <p className="max-w-lg text-xl leading-snug font-medium text-muted-foreground">
          You are the only human in a group chat with three AIs. Answer like one of them and hide in plain sight.
        </p>
      </header>

      <ul aria-hidden="true" className="grid grid-cols-4 gap-2 sm:gap-4">
        {LETTERS.map((l) => (
          <li key={l}>
            <NameTag letter={l} tilt={TILT[l]}>
              <p className="text-center text-xs font-bold sm:text-sm">Hi, I'm</p>
              <p className="type-display text-center font-mono text-5xl sm:text-7xl">{l}</p>
              <p className="mt-1 hidden text-center text-sm font-bold sm:block">Player {l}</p>
            </NameTag>
          </li>
        ))}
      </ul>

      <div className="space-y-4">
        {error && <ErrorNotice error={error} onRetry={onStart} />}
        <div className="flex flex-col gap-4 sm:flex-row">
          <Button size="lg" className="w-full sm:w-auto sm:px-10" onClick={onStart}>
            <Play /> Start the game
          </Button>
          <Button size="lg" variant="outline" className="w-full sm:w-auto" onClick={onSample}>
            <Eye /> Watch a sample game
          </Button>
        </div>
        {voiceSupported && (
          <label className="flex min-h-11 items-center gap-3 text-base text-muted-foreground">
            <Switch checked={voice} onCheckedChange={onVoice} aria-label="Read answers aloud" />
            <Volume2 className="size-5" aria-hidden="true" /> Read answers aloud
          </label>
        )}
      </div>

      <ul className="space-y-3 border-y-2 border-line py-5">
        {STEPS.map(([lead, text]) => (
          <li key={lead} className="text-lg leading-snug">
            <strong className="font-bold">{lead}</strong> <span className="text-muted-foreground">{text}</span>
          </li>
        ))}
      </ul>

      <Leaderboard title="Today's top 5" limit={5} />
    </div>
  )
}
