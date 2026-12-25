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
    <section aria-labelledby="lb-title" className="rounded-lg border-2 border-line bg-surface p-4 shadow-hard">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="lb-title" className="type-heading text-3xl">{title}</h2>
        {tabs && (
          <div role="group" aria-label="Leaderboard period" className="flex gap-1 rounded-md border-2 border-line bg-ink p-1">
            {(['today', 'all_time'] as const).map((t) => (
              <button
                key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}
                className={cn('min-h-9 rounded-sm px-4 text-sm font-bold', tab === t ? 'bg-paper text-ink' : 'text-muted-foreground hover:text-foreground')}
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
        <ol className="mt-3 divide-y-2 divide-line">
          {rows.map((r) => {
            const you = !!mine && r.nickname === mine.nickname && r.score === mine.score
            return (
              <li key={`${r.rank}-${r.nickname}`} aria-current={you || undefined} className={cn('flex items-center gap-3 px-2 py-3', you && 'rounded-md bg-paper text-ink')}>
                <span className={cn('w-7 font-mono text-base font-bold', you ? 'text-ink' : 'text-muted-foreground')}>{r.rank}</span>
                <span className="min-w-0 flex-1 truncate text-lg font-bold">
                  {r.nickname}
                  {you && <span className="ml-2 rounded-full bg-ink px-2 py-px text-xs font-bold text-paper">you</span>}
                </span>
                <span className={cn('text-sm font-semibold', you ? 'text-ink' : 'text-muted-foreground')}>{r.survived ? 'survived' : 'caught'}</span>
                <span className="w-10 text-right font-mono text-lg font-bold tabular-nums">{r.score}</span>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
