"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import { api } from "@convex/api"
import { Star } from "lucide-react"
import { cn } from "@/lib/utils"
import { addSleepLog, calcDuration } from "@/lib/sleep-storage"

const QUALITY_LABELS = ["", "Poor", "Fair", "Good", "Great", "Perfect"]

interface SleepLogFormProps {
  onLogged: () => void
  userId?: string
}

export function SleepLogForm({ onLogged, userId }: SleepLogFormProps) {
  const [bedtime, setBedtime] = useState("23:00")
  const [waketime, setWaketime] = useState("07:00")
  const [quality, setQuality] = useState(0)
  const [notes, setNotes] = useState("")
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState("")

  const logSleepMutation = useMutation(api.sleep.logSleep)

  const today = new Date().toISOString().split("T")[0]

  const previewDuration = bedtime && waketime
    ? calcDuration(bedtime, waketime)
    : null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bedtime || !waketime) {
      setError("Set both a bedtime and a wake time.")
      return
    }
    if (quality === 0) {
      setError("Choose a star rating for your sleep.")
      return
    }
    setError("")
    setLoading(true)
    try {
      const duration = calcDuration(bedtime, waketime)

      if (userId) {
        try {
          await logSleepMutation({
            userId: userId as any,
            date: today,
            bedtime,
            waketime,
            duration,
            quality,
            notes: notes || undefined,
          })
        } catch (e) {
          console.error("Convex save failed, falling back to localStorage", e)
          addSleepLog({ date: today, bedtime, waketime, quality, notes })
        }
      } else {
        addSleepLog({ date: today, bedtime, waketime, quality, notes })
      }

      setSuccess(true)
      setNotes("")
      setQuality(0)
      onLogged()
      setTimeout(() => setSuccess(false), 3000)
    } catch {
      setError("That night wasn't saved. Try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="panel">
      <h2 className="section-title">Log last night</h2>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="bedtime" className="field-label">Bedtime</label>
          <input id="bedtime" type="time" value={bedtime} onChange={(e) => setBedtime(e.target.value)} className="field" />
        </div>
        <div>
          <label htmlFor="waketime" className="field-label">Wake time</label>
          <input id="waketime" type="time" value={waketime} onChange={(e) => setWaketime(e.target.value)} className="field" />
        </div>
      </div>

      {previewDuration !== null && (
        <p className="num mt-2 text-muted">
          <span className="font-medium text-fg">{previewDuration} h</span>,{" "}
          {previewDuration >= 8 ? "goal met" : `${Math.round((8 - previewDuration) * 10) / 10} h short of 8 h`}
        </p>
      )}

      <fieldset className="mt-5">
        <legend className="field-label">Sleep quality</legend>
        <div className="-ml-2 flex items-center">
          {[1, 2, 3, 4, 5].map((star) => (
            <label
              key={star}
              className="flex size-11 cursor-pointer items-center justify-center rounded-lg text-faint hover:text-fg has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="quality"
                value={star}
                checked={quality === star}
                onChange={() => setQuality(star)}
                aria-label={`${star} of 5, ${QUALITY_LABELS[star]}`}
                className="sr-only"
              />
              <Star className={cn("size-7", star <= quality && "fill-accent text-accent")} strokeWidth={1.5} aria-hidden />
            </label>
          ))}
          {quality > 0 && <span className="ml-2 text-muted">{QUALITY_LABELS[quality]}</span>}
        </div>
      </fieldset>

      <div className="mt-4">
        <label htmlFor="sleep-notes" className="field-label">
          Notes <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="sleep-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Late meal, caffeine, travel"
          rows={2}
          className="field resize-none"
        />
      </div>

      {error && <p role="alert" className="notice notice-bad mt-4">{error}</p>}

      <div className="mt-4 flex items-center gap-4">
        <button type="submit" disabled={loading} className="btn btn-primary">
          {loading ? "Saving…" : "Save night"}
        </button>
        <span role="status" className="text-success">{success ? "Saved" : ""}</span>
      </div>
    </form>
  )
}
