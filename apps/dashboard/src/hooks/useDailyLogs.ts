"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@convex/api";
import { getQuizLogs, type QuizLog } from "@/lib/quiz-data";

/** Check-ins, newest first, one per day. Merges synced ones with the copy kept in this browser. */
export function useDailyLogs(refreshKey = 0): { logs: QuizLog[]; loading: boolean } {
  const [local, setLocal] = useState<QuizLog[] | null>(null);
  const [athleteId, setAthleteId] = useState<string | null>(null);

  useEffect(() => {
    try { setAthleteId(localStorage.getItem("athlete_id")); } catch {}
    setLocal(getQuizLogs());
  }, [refreshKey]);

  const synced = useQuery(api.dailyLogs.listRecent, athleteId ? { athleteId, limit: 30 } : "skip");

  const logs = useMemo(() => {
    const byDate = new Map<string, QuizLog>();
    for (const log of [...((synced ?? []) as QuizLog[]), ...(local ?? [])]) {
      if (!byDate.has(log.date)) byDate.set(log.date, log);
    }
    return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
  }, [synced, local]);

  return { logs, loading: local === null };
}
