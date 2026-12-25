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
    <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4">
      <p className="text-[15px] leading-relaxed">{error.message}</p>
      {wait > 0 && <p className="mt-1 font-mono text-sm text-muted-foreground">You can try again in {wait} s.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {canRetry && (
          <Button variant="outline" className="min-h-11" onClick={onRetry} disabled={wait > 0}>
            Retry
          </Button>
        )}
        {onSample && isQuota(error) && (
          <Button variant="secondary" className="min-h-11" onClick={onSample}>
            Watch a sample game
          </Button>
        )}
      </div>
    </div>
  )
}
