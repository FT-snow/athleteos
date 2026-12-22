"use client"

import { useEffect, useState } from "react"
import { useQuery } from "convex/react"
import { api } from "@convex/api"
import {
  getLast7Days,
  calcSleepDebt,
  calcAvgDuration,
  getBestNight,
  calcSleepScore,
} from "@/lib/sleep-storage"

interface SleepStatsProps {
  refreshKey: number
  userId?: string
}

export function SleepStats({ refreshKey, userId }: SleepStatsProps) {
  const [mounted, setMounted] = useState(false)
  const [convexLoaded, setConvexLoaded] = useState(false)
  const [avg, setAvg] = useState(0)
  const [debt, setDebt] = useState(0)
  const [best, setBest] = useState<number>(0)
  const [score, setScore] = useState(0)
  const [nights, setNights] = useState(0)

  const convexLogs = useQuery(
    api.sleep.getLast7Days,
    userId ? { userId: userId as any } : "skip",
  )

  useEffect(() => {
    if (convexLogs) {
      const logs = convexLogs.map((l: any) => ({
        duration: l.duration,
        quality: l.quality,
        date: l.date,
      }))
      setNights(logs.length)
      const durations = logs.map((l: any) => l.duration)
      setAvg(
        durations.length
          ? Math.round((durations.reduce((a: number, b: number) => a + b, 0) / durations.length) * 10) / 10
          : 0,
      )
      const target = 8 * logs.length
      const totalActual = durations.reduce((a: number, b: number) => a + b, 0)
      setDebt(Math.round((target - totalActual) * 10) / 10)
      setBest(durations.length ? Math.max(...durations) : 0)
      const avgQ = logs.length
        ? logs.reduce((a: any, b: any) => a + b.quality, 0) / logs.length
        : 0
      setScore(Math.round(avgQ * 2 * 10) / 10)
      setMounted(true)
      setConvexLoaded(true)
      return
    }

    if (convexLoaded) return

    const logs = getLast7Days()
    setNights(logs.length)
    setAvg(calcAvgDuration(logs))
    setDebt(calcSleepDebt(logs))
    setBest(getBestNight(logs)?.duration ?? 0)
    setScore(calcSleepScore(logs))
    setMounted(true)
  }, [convexLogs, convexLoaded, refreshKey])

  const span = nights === 1 ? "last night logged" : `last ${nights} nights logged`
  const stats = [
    { label: "Average", value: avg, unit: "h", sub: span },
    { label: "Sleep debt", value: Math.max(debt, 0), unit: "h", sub: debt > 0 ? "short of 8 h a night" : "none, you met 8 h a night" },
    { label: "Longest night", value: best, unit: "h", sub: span },
    { label: "Quality", value: score, unit: "/ 10", sub: "from your star ratings" },
  ]

  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-rule md:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col bg-surface p-4 sm:p-5">
          <dt className="text-muted">{s.label}</dt>
          <dd className="figure mt-1">
            {!mounted ? (
              <span className="skeleton block h-7 w-16" />
            ) : nights === 0 ? (
              <span className="text-faint">–</span>
            ) : (
              <>{s.value} <span className="text-sm text-muted">{s.unit}</span></>
            )}
          </dd>
          <dd className="meta mt-1">{nights === 0 ? "No nights logged" : s.sub}</dd>
        </div>
      ))}
    </dl>
  )
}
