import { useFocusOnMount } from '@/hooks/useSpeech'
import { LETTERS } from '@/lib/types'
import { PLAYER } from '@/lib/players'
import { cn } from '@/lib/utils'
import { TypingDots } from './Lineup'

/** Shown while the AI players write their round 1 answers (a few seconds). */
export function Starting() {
  const heading = useFocusOnMount<HTMLHeadingElement>()
  return (
    <div role="status" className="space-y-6 py-10 text-center">
      <h1 ref={heading} tabIndex={-1} className="text-3xl font-extrabold">Taking your seat...</h1>
      <p className="text-muted-foreground">The AI players are warming up. This takes a few seconds.</p>
      <ul className="mx-auto grid max-w-sm grid-cols-4 gap-2" aria-hidden="true">
        {LETTERS.map((l) => (
          <li key={l} className={cn('flex flex-col items-center gap-2 rounded-xl border py-3', PLAYER[l].border, PLAYER[l].tint)}>
            <span className={cn('font-mono text-xl font-bold', PLAYER[l].text)}>{l}</span>
            <TypingDots className={PLAYER[l].text} />
          </li>
        ))}
      </ul>
    </div>
  )
}
