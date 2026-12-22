"use client"

import { formatDay } from "@/lib/readiness"

export interface QuizLog {
  date: string
  sleepHours: number
  sleepQuality: number
  wakeUps: number
  morningEnergy: number
  restingHr: number
  morningFeel: number
  motivation: number
  stress: number
  focus: number
  soreness: { zone: string; rating: number }[]
  trainingLoad: number
}

export function getQuizLogs(): QuizLog[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem("athleteos_quiz_logs")
    if (!raw) return []
    return JSON.parse(raw) as QuizLog[]
  } catch {
    return []
  }
}

export function getLatestQuizLog(): QuizLog | null {
  const logs = getQuizLogs()
  return logs.length > 0 ? logs[0] : null
}

export function formatQuizLogSummary(log: QuizLog): string {
  const zones = log.soreness.map(s => `${s.zone} (${s.rating}/5)`).join(", ") || "none"
  return [
    `**Your latest check-in, ${formatDay(log.date)}**`,
    ``,
    `- Sleep: ${log.sleepHours}h (quality ${log.sleepQuality}/10, wake-ups ${log.wakeUps})`,
    `- Energy: ${log.morningEnergy}/10, morning feel ${log.morningFeel}/10, resting heart rate ${log.restingHr} bpm`,
    `- Mental: motivation ${log.motivation}/10, stress ${log.stress}/10, focus ${log.focus}/10`,
    `- Soreness: ${zones}`,
    `- Training load: ${log.trainingLoad}/10`,
  ].join("\n")
}

export function generateRecoveryPlan(log: QuizLog) {
  const recommendations: { day: string; type: string; duration: string; intensity: string; reason: string }[] = []
  const today = new Date()
  const dayNames = Array.from({ length: 7 }, (_, i) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + i).toLocaleDateString("en-US", { weekday: "short" }),
  )

  let idx = 0
  if (log.sleepHours < 6) {
    recommendations.push({ day: dayNames[idx++ % 7], type: "Rest & Nap", duration: "60 min", intensity: "Low", reason: "Sleep debt recovery" })
  }
  if (log.soreness.length > 0) {
    const zones = log.soreness.map(s => s.zone).join(", ")
    recommendations.push({ day: dayNames[idx++ % 7], type: "Light Mobility", duration: "30 min", intensity: "Low", reason: `Sore: ${zones}` })
  }
  if (log.stress > 7) {
    recommendations.push({ day: dayNames[idx++ % 7], type: "Breathwork / De-stress", duration: "20 min", intensity: "Very Low", reason: "High stress" })
  }
  if (log.trainingLoad > 7) {
    recommendations.push({ day: dayNames[idx++ % 7], type: "Active Recovery", duration: "40 min", intensity: "Low", reason: "High training load" })
  }
  if (log.morningEnergy < 5) {
    recommendations.push({ day: dayNames[idx++ % 7], type: "Rest Day", duration: "-", intensity: "-", reason: "Low energy" })
  }
  if (log.sleepHours >= 7 && log.sleepQuality >= 7 && log.motivation >= 7) {
    recommendations.push({ day: dayNames[idx++ % 7], type: "Strength Training", duration: "45 min", intensity: "Moderate", reason: "High readiness" })
  }
  if (log.motivation >= 6 && log.stress <= 5) {
    recommendations.push({ day: dayNames[idx++ % 7], type: "Conditioning", duration: "40 min", intensity: "Moderate", reason: "Good mental state" })
  }
  if (log.morningFeel >= 7) {
    recommendations.push({ day: dayNames[idx++ % 7], type: "Sport Practice", duration: "60 min", intensity: "High", reason: "Feeling fresh" })
  }
  if (idx === 0) {
    recommendations.push({ day: dayNames[0], type: "Active Recovery", duration: "30 min", intensity: "Low", reason: "Maintenance" })
    recommendations.push({ day: dayNames[1], type: "Strength", duration: "45 min", intensity: "Moderate", reason: "General fitness" })
    recommendations.push({ day: dayNames[2], type: "Rest", duration: "-", intensity: "-", reason: "Recovery" })
  }

  while (recommendations.length < 7) {
    const restTypes = ["Light Mobility", "Active Recovery", "Rest"]
    const type = restTypes[recommendations.length % restTypes.length]
    recommendations.push({
      day: dayNames[recommendations.length % 7],
      type,
      duration: type === "Rest" ? "-" : "30 min",
      intensity: type === "Rest" ? "-" : "Low",
      reason: "Easy day to recover",
    })
  }

  return recommendations.slice(0, 7)
}
