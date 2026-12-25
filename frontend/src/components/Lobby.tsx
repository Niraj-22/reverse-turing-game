import { Eye, Play, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useFocusOnMount } from '@/hooks/useSpeech'
import type { UiError } from '@/lib/game'
import { ErrorNotice } from './ErrorNotice'
import { Leaderboard } from './Leaderboard'
import { LineupHero } from './Lineup'

const STEPS = [
  ['Answer', 'Three rounds, one question each, 45 seconds on the clock.'],
  ['Read the room', 'All four answers appear together. Each AI says who it thinks is the human, and why.'],
  ['Survive the vote', 'After round 3 the AIs vote. Get fewer than two votes against you and you win.'],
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
    <div className="space-y-8">
      <header className="space-y-3 pt-2">
        <h1 ref={heading} tabIndex={-1} className="text-5xl font-extrabold tracking-tight sm:text-6xl">
          Reverse <span className="text-primary">Turing</span>
        </h1>
        <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
          You are the only human in a group chat with three AIs. Answer like one of them and hide in plain sight.
        </p>
      </header>

      <LineupHero />

      <div className="space-y-3">
        {error && <ErrorNotice error={error} onRetry={onStart} />}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button size="lg" className="min-h-14 w-full text-lg sm:w-auto sm:px-10" onClick={onStart}>
            <Play /> Start the game
          </Button>
          <Button size="lg" variant="outline" className="min-h-14 w-full sm:w-auto" onClick={onSample}>
            <Eye /> Watch a sample game
          </Button>
        </div>
        {voiceSupported && (
          <label className="flex min-h-11 items-center gap-3 text-[15px] text-muted-foreground">
            <Switch checked={voice} onCheckedChange={onVoice} aria-label="Read answers aloud" />
            <Volume2 className="size-4" aria-hidden="true" /> Read answers aloud
          </label>
        )}
      </div>

      <ol className="grid gap-3 sm:grid-cols-3">
        {STEPS.map(([title, text], i) => (
          <li key={title} className="rounded-xl border bg-card/60 p-4">
            <span className="font-mono text-sm text-primary">0{i + 1}</span>
            <h2 className="mt-1 font-bold">{title}</h2>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>

      <Leaderboard title="Today's top 5" limit={5} />
    </div>
  )
}
