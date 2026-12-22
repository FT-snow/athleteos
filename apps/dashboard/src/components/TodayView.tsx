"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { PageHeader, PageSkeleton } from "@/components/AppShell";
import { BrandVideo } from "@/components/BrandVideo";
import { ViewLink } from "@/components/ViewLink";
import { useDailyLogs } from "@/hooks/useDailyLogs";
import { useDailyNutrition } from "@/hooks/useDailyNutrition";
import { NUTRIENT_DEFS, formatNutrient } from "@/lib/nutrient-data";
import { generateRecoveryPlan } from "@/lib/quiz-data";
import { computeReadiness, formatDay, readinessFinding, readinessInputs, todayKey } from "@/lib/readiness";
import { getAllSleepLogs, type SleepEntry } from "@/lib/sleep-storage";
import type { View } from "@/lib/views";

const MACROS = NUTRIENT_DEFS.filter((d) => ["protein_g", "carbs_g", "fats_g"].includes(d.key));
const CALORIES = NUTRIENT_DEFS.find((d) => d.key === "calories")!;
const SLEEP_GOAL = 8;

function CardLink({ view, children }: { view: View; children: React.ReactNode }) {
  return (
    <ViewLink view={view} className="-mx-2 mt-auto inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg px-2 font-medium text-fg hover:underline hover:underline-offset-4">
      {children}
      <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden />
    </ViewLink>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="panel flex flex-col gap-3 pb-3">
      <h2 className="section-title">{title}</h2>
      {children}
    </section>
  );
}

export function TodayView({ onCheckIn, refreshKey }: { onCheckIn: () => void; refreshKey: number }) {
  const { logs, loading } = useDailyLogs(refreshKey);
  const { totals, meals } = useDailyNutrition();
  const [lastSleep, setLastSleep] = useState<SleepEntry | null>(null);

  useEffect(() => {
    setLastSleep(getAllSleepLogs()[0] ?? null);
  }, [refreshKey]);

  if (loading) return <PageSkeleton />;

  const today = logs.find((l) => l.date === todayKey()) ?? null;
  const latest = logs[0] ?? null;
  const plan = today ? generateRecoveryPlan(today)[0] : null;
  const calories = totals.calories || 0;
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = todayKey(6 - i);
    const log = logs.find((l) => l.date === date);
    return { date, score: log ? computeReadiness(log) : null };
  });

  return (
    <>
      <PageHeader
        title="Today"
        description={formatDay(todayKey(), { weekday: "long", month: "long", day: "numeric" })}
      />

      <section className="relative overflow-hidden rounded-2xl bg-surface">
        <div className="relative h-36 sm:absolute sm:inset-y-0 sm:right-0 sm:h-auto sm:w-1/2">
          <BrandVideo className="object-[60%_35%]" />
        </div>
        <div className="relative p-5 sm:w-1/2 sm:p-7">
          {today ? (
            <>
              <h2 className="section-title">Readiness</h2>
              <p className="num mt-2 text-4xl font-medium">
                {computeReadiness(today).toFixed(1)}
                <span className="ml-1 text-lg text-muted">/ 10</span>
              </p>
              <p className="mt-2 text-base">{readinessFinding(today)}</p>
              <dl className="mt-5 space-y-3">
                {readinessInputs(today).map((input) => (
                  <div key={input.label} className="grid grid-cols-[7.5rem_1fr_1.5rem] items-center gap-3">
                    <dt className="text-muted">{input.label}</dt>
                    <dd className="bar" aria-hidden><span style={{ width: `${input.value * 10}%` }} /></dd>
                    <dd className="num text-right">{input.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="meta mt-4">Readiness is the average of these four answers.</p>
            </>
          ) : (
            <div className="sm:py-10">
              <h2 className="text-xl font-semibold leading-tight">How ready are you today?</h2>
              <p className="mt-2 max-w-[44ch] text-base text-muted">
                Ten quick questions about sleep, energy and soreness set your readiness score and this week&apos;s recovery plan.
              </p>
              <button onClick={onCheckIn} className="btn btn-primary mt-5">Start check-in</button>
              {latest && (
                <p className="meta mt-4">
                  Last check-in {formatDay(latest.date)}: readiness {computeReadiness(latest).toFixed(1)} / 10.
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <Card title="Sleep">
          {lastSleep ? (
            <>
              <p className="figure">{lastSleep.duration} <span className="text-sm text-muted">h of {SLEEP_GOAL} h</span></p>
              <div className="bar"><span style={{ width: `${Math.min(lastSleep.duration / SLEEP_GOAL, 1) * 100}%` }} /></div>
              <p className="meta">{lastSleep.date === todayKey() ? "Last night" : `Logged ${formatDay(lastSleep.date)}`}</p>
            </>
          ) : (
            <p className="text-muted">No nights logged yet.</p>
          )}
          <CardLink view="sleep">{lastSleep ? "Open sleep" : "Log a night"}</CardLink>
        </Card>

        <Card title="Food">
          {meals.length > 0 ? (
            <>
              <p className="figure">
                {formatNutrient(CALORIES, calories).value}{" "}
                <span className="text-sm text-muted">of {formatNutrient(CALORIES, calories).target} kcal</span>
              </p>
              <div className="bar"><span style={{ width: `${Math.min(calories / CALORIES.target, 1) * 100}%` }} /></div>
              <p className="meta num">
                {MACROS.map((d) => `${d.label} ${formatNutrient(d, totals[d.key] || 0).value} g`).join(", ")}
              </p>
            </>
          ) : (
            <p className="text-muted">Nothing logged today. Your target is {formatNutrient(CALORIES, 0).target} kcal.</p>
          )}
          <CardLink view="nutrisync">{meals.length > 0 ? "Open food log" : "Log food"}</CardLink>
        </Card>

        <Card title="Recovery plan">
          {plan ? (
            <>
              <p className="text-xl font-medium leading-tight">{plan.type}</p>
              <p className="meta">
                {plan.duration === "-" ? "All day" : `${plan.duration}, ${plan.intensity.toLowerCase()} intensity`}. {plan.reason}.
              </p>
            </>
          ) : (
            <p className="text-muted">Check in to get a plan for the week.</p>
          )}
          <CardLink view="recovery">Open recovery</CardLink>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <section className="panel">
          <h2 className="section-title">Readiness, last 7 days</h2>
          {logs.length > 0 ? (
            <ol className="mt-4 grid grid-cols-7 gap-2">
              {week.map((d) => (
                <li key={d.date} className="text-center">
                  <span className="num block text-sm">{d.score === null ? <span className="text-faint">–</span> : d.score.toFixed(1)}</span>
                  <span className="mt-1 flex h-28 items-end border-b border-control" aria-hidden>
                    <span className="mx-auto block w-full max-w-8 bg-accent" style={{ height: `${(d.score ?? 0) * 10}%` }} />
                  </span>
                  <span className="mt-1 block text-xs text-muted">{formatDay(d.date, { weekday: "short" })}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="empty mt-4">Each check-in adds a day here.</p>
          )}
        </section>

        <section className="panel">
          <h2 className="section-title">Train</h2>
          <ul className="rows mt-2">
            {([
              ["formiq", "Form IQ", "Check a lift with your camera or a video"],
              ["aicoach", "AI Coach", "Ask about training, food or recovery"],
              ["rehab", "Rehab", "Browse injury protocols and exercises"],
            ] as const).map(([view, label, text]) => (
              <li key={view}>
                <ViewLink view={view} className="group -mx-2 flex min-h-16 items-center justify-between gap-4 rounded-lg px-2 py-2 transition-colors hover:bg-raised">
                  <span>
                    <span className="block font-medium">{label}</span>
                    <span className="meta block">{text}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-muted group-hover:text-fg" strokeWidth={1.5} aria-hidden />
                </ViewLink>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
