import type { CSSProperties, ReactNode } from 'react'
import { PLAYER } from '@/lib/players'
import type { Letter } from '@/lib/types'
import { cn } from '@/lib/utils'
import { LetterBadge } from './LetterBadge'
import { TypingDots } from './TypingDots'

interface BubbleProps {
  letter: Letter
  /** Shown above the text, e.g. "Player B" or a persona name. */
  label?: string
  /** Marks the bubble as the visitor's own with a small ink badge. */
  you?: boolean
  muted?: boolean
  children: ReactNode
  className?: string
  style?: CSSProperties
}

/** The reusable unit: avatar chip, a solid player-colour bubble with ink text and a hard tail. Long text wraps. */
export function ChatBubble({ letter, label, you, muted, children, className, style }: BubbleProps) {
  const p = PLAYER[letter]
  return (
    <div className={cn('flex items-start gap-3', className)} style={style}>
      <LetterBadge letter={letter} />
      <div className="min-w-0 flex-1">
        {(label || you) && (
          <p className="mb-1 flex items-center gap-2 text-sm font-bold">
            {label && <span className={p.text}>{label}</span>}
            {you && <span className="rounded-full bg-paper px-2 py-px text-xs font-bold text-ink">you</span>}
          </p>
        )}
        <div className={cn('relative rounded-lg border-2 border-ink px-4 py-3 text-base leading-relaxed font-medium break-words whitespace-pre-wrap shadow-hard-sm', p.solidInk, muted && 'italic opacity-80')}>
          <span aria-hidden="true" className={cn('absolute top-3 -left-[11px] block h-4 w-3 [clip-path:polygon(100%_0,100%_100%,0_50%)]', p.solid)} />
          {children}
        </div>
      </div>
    </div>
  )
}

/** A bubble that is not written yet: the avatar and three dots. Shown by itself (waiting) or stacked under a bubble that arrives later. */
export function TypingBubble({ letter, className, style }: { letter: Letter; className?: string; style?: CSSProperties }) {
  const p = PLAYER[letter]
  return (
    <div aria-hidden="true" className={cn('flex items-start gap-3', className)} style={style}>
      <LetterBadge letter={letter} />
      <div className={cn('relative rounded-lg border-2 border-ink px-4 py-3.5 shadow-hard-sm', p.solidInk)}>
        <span className={cn('absolute top-3 -left-[11px] block h-4 w-3 [clip-path:polygon(100%_0,100%_100%,0_50%)]', p.solid)} />
        <TypingDots />
      </div>
    </div>
  )
}
