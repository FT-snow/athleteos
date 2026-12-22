"use client";

import { useMemo, useState } from "react";
import { PageHeader } from "@/components/AppShell";
import { CoachAdvice } from "@/components/CoachAdvice";
import { useDailyLogs } from "@/hooks/useDailyLogs";
import { generateRecoveryPlan } from "@/lib/quiz-data";
import { formatDay, todayKey } from "@/lib/readiness";
import type { Sport } from "@/lib/athlete-data";

const TABS = { plan: "Recovery plan", advice: "Ask the coach" } as const;

interface RecoveryHubProps {
  sport?: Sport;
  onCheckIn: () => void;
  refreshKey: number;
}

export function RecoveryHub({ sport = "General Fitness", onCheckIn, refreshKey }: RecoveryHubProps) {
  const [activeTab, setActiveTab] = useState<keyof typeof TABS>("plan");
  const { logs, loading } = useDailyLogs(refreshKey);
  const latest = logs[0] ?? null;
  const plan = useMemo(() => (latest ? generateRecoveryPlan(latest) : []), [latest]);
  const isStale = latest !== null && latest.date !== todayKey();

  return (
    <>
      <PageHeader
        title="Recovery"
        description={latest ? `Seven days, based on your check-in from ${formatDay(latest.date)}.` : "A seven-day plan from your daily check-in."}
        action={isStale ? <button onClick={onCheckIn} className="btn btn-primary">Update with today&apos;s check-in</button> : undefined}
      />

      <div className="segmented mb-4" role="group" aria-label="Recovery">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((t) => (
          <button key={t} onClick={() => setActiveTab(t)} aria-pressed={activeTab === t}>{TABS[t]}</button>
        ))}
      </div>

      {activeTab === "advice" ? (
        <CoachAdvice
          context={`recovery, main sport: ${sport}`}
          placeholder="Ask about rest, soreness or easy sessions"
          suggestions={["How should I recover from a hard session?", "Should I train when sore?"]}
        />
      ) : loading ? (
        <div className="skeleton h-96" role="status"><span className="sr-only">Loading</span></div>
      ) : plan.length > 0 ? (
        <ol className="panel rows py-1">
          {plan.map((day, i) => (
            <li key={day.day} className="grid grid-cols-[4.5rem_1fr] items-baseline gap-x-4 py-4 md:grid-cols-[6rem_1fr_7rem_9rem]">
              <span className={i === 0 ? "font-medium" : "text-muted"}>{i === 0 ? "Today" : day.day}</span>
              <div>
                <p className="text-base font-medium">{day.type}</p>
                <p className="meta">{day.reason}</p>
              </div>
              <span className="num col-start-2 mt-1 md:col-start-auto md:mt-0 md:text-right">{day.duration === "-" ? "All day" : day.duration}</span>
              <span className="col-start-2 text-muted md:col-start-auto md:text-right">{day.intensity === "-" ? "Rest" : `${day.intensity} intensity`}</span>
            </li>
          ))}
        </ol>
      ) : (
        <div className="panel">
          <div className="empty flex flex-wrap items-center justify-between gap-4">
            <p>Your plan appears after your first check-in.</p>
            <button onClick={onCheckIn} className="btn btn-primary">Start check-in</button>
          </div>
        </div>
      )}
    </>
  );
}
