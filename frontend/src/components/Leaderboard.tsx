import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import type { Leaderboard as Board, LeaderRow } from '@/lib/types'
import { cn } from '@/lib/utils'

interface Props {
  limit?: number
  title: string
  /** Highlights the row with this nickname and score. */
  mine?: { nickname: string; score: number } | null
  tabs?: boolean
}

/** Today's best scores. Fails quietly: if the call does not work there is simply no list. */
export function Leaderboard({ limit = 10, title, mine, tabs }: Props) {
  const [board, setBoard] = useState<Board | null>(null)
  const [tab, setTab] = useState<'today' | 'all_time'>('today')
  useEffect(() => {
    let alive = true
    api.leaderboard().then((b) => alive && setBoard(b)).catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  if (!board) return null
  const rows: LeaderRow[] = board[tab].slice(0, limit)
  return (
    <section aria-labelledby="lb-title" className="rounded-2xl border bg-card/60 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="lb-title" className="text-lg font-bold">{title}</h2>
        {tabs && (
          <div role="group" aria-label="Leaderboard period" className="flex gap-1 rounded-lg bg-white/5 p-1">
            {(['today', 'all_time'] as const).map((t) => (
              <button
                key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}
                className={cn('min-h-9 rounded-md px-3 text-sm font-semibold', tab === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
              >
                {t === 'today' ? 'Today' : 'All time'}
              </button>
            ))}
          </div>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="mt-3 text-muted-foreground">No scores yet. Yours could be first.</p>
      ) : (
        <ol className="mt-3 divide-y divide-border">
          {rows.map((r) => {
            const you = !!mine && r.nickname === mine.nickname && r.score === mine.score
            return (
              <li key={`${r.rank}-${r.nickname}`} aria-current={you || undefined} className={cn('flex items-center gap-3 px-2 py-2.5', you && 'rounded-lg bg-primary/10 ring-1 ring-primary/50')}>
                <span className="w-7 font-mono text-sm text-muted-foreground">{r.rank}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">
                  {r.nickname}
                  {you && <span className="ml-2 font-mono text-xs font-normal text-primary">you</span>}
                </span>
                <span className="text-sm text-muted-foreground">{r.survived ? 'survived' : 'caught'}</span>
                <span className="w-10 text-right font-mono font-bold tabular-nums">{r.score}</span>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
