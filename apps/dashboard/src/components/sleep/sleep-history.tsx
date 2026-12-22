"use client"

import { useEffect, useState } from "react"
import { useQuery } from "convex/react"
import { api } from "@convex/api"
import { Trash2, Star } from "lucide-react"
import { cn } from "@/lib/utils"
import { SleepEntry, getAllSleepLogs, deleteSleepLog, convexToSleepEntry } from "@/lib/sleep-storage"
import { formatDay } from "@/lib/readiness"

interface SleepHistoryProps {
  refreshKey: number
  onDeleted: () => void
  userId?: string
}

export function SleepHistory({ refreshKey, onDeleted, userId }: SleepHistoryProps) {
  const [logs, setLogs] = useState<SleepEntry[]>([])
  const [mounted, setMounted] = useState(false)
  const [convexLoaded, setConvexLoaded] = useState(false)

  const convexLogs = useQuery(
    api.sleep.getSleepLogs,
    userId ? { userId: userId as any } : "skip",
  )

  useEffect(() => {
    if (convexLogs) {
      setLogs(convexLogs.map((l: any) => convexToSleepEntry(l)))
      setMounted(true)
      setConvexLoaded(true)
      return
    }

    if (convexLoaded) return

    setLogs(getAllSleepLogs())
    setMounted(true)
  }, [convexLogs, refreshKey, convexLoaded])

  const handleDelete = (id: string) => {
    deleteSleepLog(id)
    onDeleted()
  }

  return (
    <section className="panel">
      <h2 className="section-title">History</h2>
      {!mounted ? (
        <div className="mt-4 space-y-3" role="status">
          <span className="sr-only">Loading</span>
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-12" />)}
        </div>
      ) : logs.length === 0 ? (
        <p className="empty mt-4">No nights logged yet. Log last night to start your history.</p>
      ) : (
        <ul className="rows mt-2">
          {logs.map((entry) => (
            <li key={entry.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <p className="font-medium">{formatDay(entry.date)}</p>
                  <p className={cn("num font-medium", entry.duration < 6 && "text-danger")}>{entry.duration} h</p>
                </div>
                <div className="bar my-2" aria-hidden><span style={{ width: `${Math.min(entry.duration / 8, 1) * 100}%` }} /></div>
                <div className="meta flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="num">{entry.bedtime} to {entry.waketime}</span>
                  <span className="flex" role="img" aria-label={`Quality ${entry.quality} of 5`}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={cn("size-3.5", s <= Math.round(entry.quality) ? "fill-muted text-muted" : "text-control")}
                        strokeWidth={1.5}
                        aria-hidden
                      />
                    ))}
                  </span>
                  {entry.notes && <span className="min-w-0 truncate">{entry.notes}</span>}
                </div>
              </div>
              {/* The backend has no delete for synced nights, so only offer it for local ones. */}
              {!convexLoaded && (
                <button onClick={() => handleDelete(entry.id)} className="icon-btn hover:text-danger" aria-label={`Delete ${formatDay(entry.date)}`}>
                  <Trash2 className="size-4" strokeWidth={1.5} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
