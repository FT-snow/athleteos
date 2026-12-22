"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@convex/api";
import { PageHeader, PageSkeleton } from "@/components/AppShell";
import { LineChart } from "@/components/LineChart";
import { ViewLink } from "@/components/ViewLink";
import { useDailyLogs } from "@/hooks/useDailyLogs";
import { useDailyNutrition } from "@/hooks/useDailyNutrition";
import { NUTRIENT_DEFS, formatNutrient } from "@/lib/nutrient-data";
import { getProfile } from "@/lib/profile-storage";
import { computeReadiness, computeRecovery, computeStreak, formatDay, todayKey } from "@/lib/readiness";
import { calcAvgDuration, calcSleepScore, getAllSleepLogs, type SleepEntry } from "@/lib/sleep-storage";

function relativeDay(date: string): string {
  if (date === todayKey()) return "Today";
  if (date === todayKey(1)) return "Yesterday";
  return formatDay(date);
}

function getInitials(name: string): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

const TRENDS = {
  readiness: "Readiness",
  recovery: "Recovery",
  sleep: "Sleep quality",
} as const;

const DAY_NUTRIENTS = NUTRIENT_DEFS.filter((d) => ["calories", "protein_g", "carbs_g", "fats_g"].includes(d.key));

interface ActivityItem {
  id: string;
  date: string;
  label: string;
  detail: string;
}

export function ProfileDashboard() {
  const user = useQuery(api.users.getUser);
  const { logs, loading } = useDailyLogs();
  const { meals, totals } = useDailyNutrition();
  const [hydrated, setHydrated] = useState(false);
  const [athleteId, setAthleteId] = useState<string | null>(null);
  const [sleepLogs, setSleepLogs] = useState<SleepEntry[]>([]);
  const [trend, setTrend] = useState<keyof typeof TRENDS>("readiness");

  useEffect(() => {
    try { setAthleteId(localStorage.getItem("athlete_id")); } catch {}
    setSleepLogs(getAllSleepLogs());
    setHydrated(true);
  }, []);

  const convexProfile = useQuery(api.athletes.getByAthleteId, athleteId ? { athleteId } : "skip");

  const resolvedProfile = useMemo(() => {
    if (!hydrated) return null;
    const storedSport = localStorage.getItem("athlete_sport");
    const localProfile = getProfile();
    if (convexProfile) {
      return {
        name: convexProfile.name || localProfile?.name || "",
        username: convexProfile.username || localProfile?.username || "",
        sport: convexProfile.sport || storedSport || "General Fitness",
        age: convexProfile.age ?? localProfile?.age ?? null,
        gender: convexProfile.gender || localProfile?.gender || "",
        weight: convexProfile.weight ?? localProfile?.weight ?? null,
        height: convexProfile.height ?? localProfile?.height ?? null,
        birthday: convexProfile.birthday || localProfile?.birthday || "",
      };
    }
    return localProfile || {
      name: "",
      username: "",
      sport: storedSport || "General Fitness",
      age: null,
      gender: "",
      weight: null,
      height: null,
      birthday: "",
    };
  }, [convexProfile, hydrated]);

  const week = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const date = todayKey(6 - i);
        const log = logs.find((l) => l.date === date);
        const night = sleepLogs.find((s) => s.date === date);
        return {
          date,
          readiness: log ? computeReadiness(log) : null,
          recovery: log ? computeRecovery(log) : null,
          sleep: log ? log.sleepQuality : night ? night.quality * 2 : null,
        };
      }),
    [logs, sleepLogs],
  );

  const activities = useMemo(() => {
    const items: ActivityItem[] = [
      ...sleepLogs.slice(0, 10).map((s) => ({
        id: `sleep-${s.id}`,
        date: s.date,
        label: "Night logged",
        detail: `${s.duration} h, quality ${s.quality} of 5`,
      })),
      ...logs.slice(0, 10).map((l) => ({
        id: `check-in-${l.date}`,
        date: l.date,
        label: "Check-in",
        detail: `Readiness ${computeReadiness(l).toFixed(1)} / 10`,
      })),
    ];
    if (meals.length > 0) {
      items.push({
        id: "meals-today",
        date: todayKey(),
        label: "Food logged",
        detail: `${meals.length} ${meals.length === 1 ? "item" : "items"}, ${Math.round(totals.calories || 0).toLocaleString("en-US")} kcal`,
      });
    }
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  }, [sleepLogs, logs, meals, totals]);

  if (!hydrated || loading || !resolvedProfile) return <PageSkeleton />;

  const displayName = resolvedProfile.name || "Athlete";
  const latest = logs[0] ?? null;
  const last7Sleep = sleepLogs.slice(0, 7);
  const streak = computeStreak(logs.map((l) => l.date));
  const facts = [
    { label: "Sport", value: resolvedProfile.sport },
    { label: "Age", value: resolvedProfile.age },
    { label: "Gender", value: resolvedProfile.gender },
    { label: "Weight", value: resolvedProfile.weight && `${resolvedProfile.weight} kg` },
    { label: "Height", value: resolvedProfile.height && `${resolvedProfile.height} cm` },
  ].filter((f) => f.value);
  const stats = [
    { label: "Readiness", value: latest && computeReadiness(latest).toFixed(1), unit: "/ 10", sub: latest ? formatDay(latest.date) : "No check-in yet" },
    { label: "Check-in streak", value: logs.length > 0 ? streak : null, unit: streak === 1 ? "day" : "days", sub: logs.length > 0 ? "in a row" : "No check-in yet" },
    { label: "Average sleep", value: last7Sleep.length > 0 ? calcAvgDuration(last7Sleep) : null, unit: "h", sub: last7Sleep.length > 0 ? `last ${last7Sleep.length} logged` : "No nights logged" },
    { label: "Sleep quality", value: last7Sleep.length > 0 ? calcSleepScore(last7Sleep) : null, unit: "/ 10", sub: last7Sleep.length > 0 ? `last ${last7Sleep.length} logged` : "No nights logged" },
  ];

  return (
    <>
      <PageHeader title="Profile" />

      <section className="panel flex flex-wrap items-center gap-x-10 gap-y-5">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex size-14 flex-none items-center justify-center rounded-full bg-active text-lg font-medium" aria-hidden>
            {getInitials(displayName)}
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-semibold leading-tight">{displayName}</h2>
            <p className="meta break-words">
              {[resolvedProfile.username && `@${resolvedProfile.username}`, (user as { email?: string } | null | undefined)?.email].filter(Boolean).join(", ")}
            </p>
          </div>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="meta">{f.label}</dt>
              <dd className="num">{f.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-rule md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-surface p-4 sm:p-5">
            <dt className="text-muted">{s.label}</dt>
            <dd className="figure mt-1">
              {s.value === null ? <span className="text-faint">–</span> : <>{s.value} <span className="text-sm text-muted">{s.unit}</span></>}
            </dd>
            <dd className="meta mt-1">{s.sub}</dd>
          </div>
        ))}
      </dl>

      <section className="panel mt-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="section-title">Last 7 days</h2>
          <div className="segmented bg-background" role="group" aria-label="Measure">
            {(Object.keys(TRENDS) as (keyof typeof TRENDS)[]).map((key) => (
              <button key={key} onClick={() => setTrend(key)} aria-pressed={trend === key}>{TRENDS[key]}</button>
            ))}
          </div>
        </div>
        {week.some((d) => d[trend] !== null) ? (
          <LineChart
            label={TRENDS[trend]}
            labels={week.map((d) => formatDay(d.date, { weekday: "short" }))}
            values={week.map((d) => d[trend])}
          />
        ) : (
          <p className="empty">Nothing recorded this week. Your daily check-ins will draw this line.</p>
        )}
      </section>

      <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
        <section className="panel">
          <h2 className="section-title">Food today</h2>
          {meals.length === 0 ? (
            <p className="empty mt-4">
              Nothing logged today.{" "}
              <ViewLink view="nutrisync" className="font-medium text-fg underline underline-offset-4">Log food</ViewLink>
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {DAY_NUTRIENTS.map((d) => {
                const current = totals[d.key] || 0;
                const { value, target, unit } = formatNutrient(d, current);
                return (
                  <div key={d.key}>
                    <div className="flex justify-between gap-3">
                      <span>{d.label}</span>
                      <span className="num text-muted"><span className="text-fg">{value}</span> / {target} {unit}</span>
                    </div>
                    <div className="bar mt-1.5" aria-hidden><span style={{ width: `${Math.min(current / d.target, 1) * 100}%` }} /></div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="panel">
          <h2 className="section-title">Recent activity</h2>
          {activities.length === 0 ? (
            <p className="empty mt-4">Check-ins, nights and food you log will show up here.</p>
          ) : (
            <ul className="rows mt-2">
              {activities.map((item) => (
                <li key={item.id} className="flex items-baseline justify-between gap-4 py-2.5">
                  <span className="min-w-0">
                    <span className="font-medium">{item.label}</span>
                    <span className="meta num block">{item.detail}</span>
                  </span>
                  <span className="meta whitespace-nowrap">{relativeDay(item.date)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
