import type { QuizLog } from "@/lib/quiz-data";

type ReadinessLog = Pick<QuizLog, "sleepQuality" | "morningFeel" | "motivation" | "stress">;

const round1 = (n: number) => Math.round(n * 10) / 10;

// Readiness is the plain average of these four, each out of 10.
export function readinessInputs(log: ReadinessLog): { label: string; value: number }[] {
  return [
    { label: "Sleep quality", value: log.sleepQuality },
    { label: "Morning feel", value: log.morningFeel },
    { label: "Motivation", value: log.motivation },
    { label: "Calm", value: 10 - log.stress },
  ];
}

export function computeReadiness(log: ReadinessLog): number {
  const inputs = readinessInputs(log);
  return round1(inputs.reduce((sum, i) => sum + i.value, 0) / inputs.length);
}

export function computeRecovery(log: ReadinessLog): number {
  return round1((log.morningFeel + log.motivation + (10 - log.stress)) / 3);
}

export function readinessFinding(log: ReadinessLog): string {
  const inputs = readinessInputs(log);
  const lowest = Math.min(...inputs.map((i) => i.value));
  const highest = Math.max(...inputs.map((i) => i.value));
  if (lowest === highest) return `All four inputs sit at ${lowest} out of 10.`;
  const low = inputs.filter((i) => i.value === lowest).map((i) => i.label.toLowerCase());
  const names = low.length > 1 ? `${low.slice(0, -1).join(", ")} and ${low[low.length - 1]}` : low[0];
  return `Held back most by ${names}, at ${lowest} out of 10.`;
}

export function todayKey(offsetDays = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - offsetDays);
  return d.toISOString().split("T")[0];
}

export function computeStreak(dates: string[]): number {
  const days = new Set(dates);
  // A streak still stands until today is over.
  let offset = days.has(todayKey()) ? 0 : 1;
  let streak = 0;
  while (days.has(todayKey(offset))) {
    streak++;
    offset++;
  }
  return streak;
}

export function formatDay(date: string, options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", options);
}
