import { Button } from '@/components/ui/button'
import { useCountdown } from '@/hooks/useCountdown'
import { isQuota, isRetryable } from '@/lib/api'
import type { UiError } from '@/lib/game'
import { useState } from 'react'

/** A friendly message for a failed call, with Retry where asking again can work and the sample game where the AI quota is used up. */
export function ErrorNotice({ error, onRetry, onSample }: { error: UiError; onRetry?: () => void; onSample?: () => void }) {
  const [endsAt] = useState(() => (error.retryAfter ? Date.now() + error.retryAfter * 1000 : 0))
  const wait = useCountdown(endsAt)
  const canRetry = onRetry && isRetryable(error)
  return (
    <div role="alert" className="rounded-lg border-2 border-coral bg-surface p-4 shadow-hard">
      <p className="text-base leading-relaxed font-semibold">{error.message}</p>
      {wait > 0 && <p className="mt-1 font-mono text-sm text-muted-foreground">You can try again in {wait} s.</p>}
      {(canRetry || (onSample && isQuota(error))) && (
        <div className="mt-3 flex flex-wrap gap-3">
          {canRetry && (
            <Button variant="danger" onClick={onRetry} disabled={wait > 0}>
              Retry
            </Button>
          )}
          {onSample && isQuota(error) && (
            <Button variant="secondary" onClick={onSample}>
              Watch a sample game
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
