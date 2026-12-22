"use client"

import { useMemo } from "react"
import ReactMarkdown from "react-markdown"
import { PageHeader } from "@/components/AppShell"
import { CoachThread } from "@/components/CoachThread"
import { useDailyLogs } from "@/hooks/useDailyLogs"
import { formatQuizLogSummary } from "@/lib/quiz-data"

const SUGGESTIONS = [
  "Plan my training this week",
  "What should I eat today?",
  "How is my recovery looking?",
  "Am I ready for a hard session?",
]

export function AICoachView() {
  const { logs } = useDailyLogs()
  const latestLog = logs[0] ?? null

  const coachContext = useMemo(() => {
    if (!latestLog) return ""
    const zones = latestLog.soreness.map(s => `${s.zone} (${s.rating}/5)`).join(", ") || "none"
    return `ATHLETE DATA — Sleep: ${latestLog.sleepHours}h/${latestLog.sleepQuality}/10, Energy: ${latestLog.morningEnergy}/10, HRV feel: ${latestLog.morningFeel}/10, RHR: ${latestLog.restingHr}, Motivation: ${latestLog.motivation}/10, Stress: ${latestLog.stress}/10, Focus: ${latestLog.focus}/10, Soreness: ${zones}, Training load: ${latestLog.trainingLoad}/10`
  }, [latestLog])

  return (
    <>
      <PageHeader
        title="AI Coach"
        description={latestLog ? "Answers take your latest check-in into account." : "Check in from Today and the coach can use your sleep, stress and soreness."}
      />
      <section className="panel">
        <CoachThread
          context={coachContext}
          placeholder="Ask about training, food or recovery"
          suggestions={SUGGESTIONS}
          className="h-[calc(100dvh-240px)] min-h-[420px] lg:h-[calc(100dvh-200px)]"
          intro={
            latestLog && (
              <div className="md border-b border-rule pb-4 text-muted [&_strong]:text-fg">
                <ReactMarkdown>{formatQuizLogSummary(latestLog)}</ReactMarkdown>
              </div>
            )
          }
        />
      </section>
    </>
  )
}
