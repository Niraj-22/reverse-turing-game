import { useFocusOnMount } from '@/hooks/useSpeech'
import { LETTERS } from '@/lib/types'
import { TypingBubble } from './ChatBubble'

/** Shown while the AI players write their round 1 answers (a few seconds). */
export function Starting() {
  const heading = useFocusOnMount<HTMLHeadingElement>()
  return (
    <div role="status" className="space-y-8 py-10">
      <div className="space-y-2">
        <h1 ref={heading} tabIndex={-1} className="type-display text-6xl sm:text-7xl">Taking your seat...</h1>
        <p className="text-xl font-medium text-muted-foreground">The AI players are warming up. This takes a few seconds.</p>
      </div>
      <div className="space-y-4" aria-hidden="true">
        {LETTERS.map((l) => (
          <TypingBubble key={l} letter={l} />
        ))}
      </div>
    </div>
  )
}
