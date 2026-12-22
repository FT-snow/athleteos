"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import { api } from "@convex/api"
import { Modal } from "@/components/ui/modal"
import { cn } from "@/lib/utils"
import type { ProfileData } from "@/lib/profile-storage"

interface ProfileSetupModalProps {
  isOpen: boolean
  athleteId: string
  onComplete: (profile: ProfileData) => void
}

const GENDER_OPTIONS = [
  "Male",
  "Female",
  "Non-binary",
  "Genderfluid",
  "Transgender Male",
  "Transgender Female",
  "Agender",
  "Bigender",
  "Prefer not to say",
  "Other",
]

const SPORT_OPTIONS = [
  "General Fitness",
  "Running",
  "Cycling",
  "Swimming",
  "Weightlifting",
  "CrossFit",
  "Basketball",
  "Soccer",
  "Tennis",
  "Football",
  "Baseball",
  "Golf",
  "Yoga",
  "Pilates",
  "Martial Arts",
  "Dance",
  "Hiking",
  "Rowing",
  "Boxing",
  "Rock Climbing",
  "Other",
]

export function ProfileSetupModal({ isOpen, athleteId, onComplete }: ProfileSetupModalProps) {
  const [step, setStep] = useState(0)
  const [name, setName] = useState("")
  const [username, setUsername] = useState("")
  const [age, setAge] = useState<number | "">("")
  const [birthday, setBirthday] = useState("")
  const [weight, setWeight] = useState<number | "">("")
  const [height, setHeight] = useState<number | "">("")
  const [gender, setGender] = useState("")
  const [genderOther, setGenderOther] = useState("")
  const [sport, setSport] = useState("General Fitness")
  const [sportOther, setSportOther] = useState("")
  const [saving, setSaving] = useState(false)

  const saveProfile = useMutation(api.athletes.createOrUpdate)

  const totalSteps = 4

  const handleNext = () => {
    if (step < totalSteps - 1) setStep(step + 1)
  }

  const handlePrev = () => {
    if (step > 0) setStep(step - 1)
  }

  const canGoNext = (): boolean => {
    switch (step) {
      case 0: return name.trim().length > 0 && username.trim().length > 0 && age !== "" && birthday.length > 0
      case 1: return weight !== "" && height !== ""
      case 2: return gender.length > 0 && (gender !== "Other" || genderOther.trim().length > 0)
      case 3: return sport.length > 0 && (sport !== "Other" || sportOther.trim().length > 0)
      default: return true
    }
  }

  const handleFinish = async () => {
    if (!name.trim() || !username.trim() || age === "" || !birthday || weight === "" || height === "" || !gender || !sport) {
      return
    }
    setSaving(true)
    const finalGender = gender === "Other" ? genderOther : gender
    const finalSport = sport === "Other" ? sportOther : sport
    const profile: ProfileData = {
      name: name.trim(),
      username: username.trim(),
      age: Number(age),
      birthday,
      weight: Number(weight),
      height: Number(height),
      gender: finalGender || "Prefer not to say",
      sport: finalSport,
    }

    try {
      await saveProfile({
        athleteId,
        name: profile.name,
        username: profile.username,
        sport: profile.sport,
        primaryMuscles: ["Full Body"],
        age: profile.age,
        birthday: profile.birthday,
        weight: profile.weight,
        height: profile.height,
        gender: profile.gender,
      })
    } catch {}

    onComplete(profile)
  }

  const stepLabels = ["About you", "Height and weight", "Gender", "Main sport"]
  const isLastStep = step === totalSteps - 1

  return (
    <Modal
      open={isOpen}
      title="Set up your profile"
      description={`Step ${step + 1} of ${totalSteps}: ${stepLabels[step]}`}
      footer={
        <>
          <button type="button" onClick={handlePrev} disabled={step === 0} className="btn">Back</button>
          <button type="submit" form="profile-setup" disabled={!canGoNext() || saving} className="btn btn-primary ml-auto">
            {saving ? "Saving…" : isLastStep ? "Finish" : "Next"}
          </button>
        </>
      }
    >
      <form
        id="profile-setup"
        className="min-h-64 space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!canGoNext() || saving) return
          if (isLastStep) handleFinish()
          else handleNext()
        }}
      >
        {step === 0 && (
          <>
            <Field label="Full name" id="setup-name">
              <input id="setup-name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} className="field" />
            </Field>
            <Field label="Username" id="setup-username">
              <input
                id="setup-username"
                autoComplete="username"
                autoCapitalize="none"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="field"
              />
            </Field>
            <div className="grid grid-cols-[1fr_2fr] gap-3">
              <Field label="Age" id="setup-age">
                <input
                  id="setup-age"
                  type="number"
                  inputMode="numeric"
                  required
                  min={13}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value === "" ? "" : Number(e.target.value))}
                  className="field"
                />
              </Field>
              <Field label="Birthday" id="setup-birthday">
                <input id="setup-birthday" type="date" required value={birthday} onChange={(e) => setBirthday(e.target.value)} className="field" />
              </Field>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Weight (kg)" id="setup-weight">
                <input
                  id="setup-weight"
                  type="number"
                  inputMode="decimal"
                  required
                  min={20}
                  max={400}
                  step={0.1}
                  value={weight}
                  onChange={(e) => setWeight(e.target.value === "" ? "" : Number(e.target.value))}
                  className="field"
                />
              </Field>
              <Field label="Height (cm)" id="setup-height">
                <input
                  id="setup-height"
                  type="number"
                  inputMode="decimal"
                  required
                  min={50}
                  max={300}
                  step={0.5}
                  value={height}
                  onChange={(e) => setHeight(e.target.value === "" ? "" : Number(e.target.value))}
                  className="field"
                />
              </Field>
            </div>
            <p className="meta">Shown on your profile.</p>
          </>
        )}

        {step === 2 && (
          <>
            <OptionGrid legend="Gender" name="gender" options={GENDER_OPTIONS} value={gender} onChange={setGender} />
            {gender === "Other" && (
              <Field label="Your gender" id="setup-gender-other">
                <input id="setup-gender-other" required value={genderOther} onChange={(e) => setGenderOther(e.target.value)} className="field" />
              </Field>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <OptionGrid legend="Main sport" name="sport" options={SPORT_OPTIONS} value={sport} onChange={setSport} />
            {sport === "Other" && (
              <Field label="Your sport" id="setup-sport-other">
                <input id="setup-sport-other" required value={sportOther} onChange={(e) => setSportOther(e.target.value)} className="field" />
              </Field>
            )}
          </>
        )}
      </form>
    </Modal>
  )
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      {children}
    </div>
  )
}

function OptionGrid({ legend, name, options, value, onChange }: {
  legend: string
  name: string
  options: string[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <label
            key={option}
            className={cn(
              "flex min-h-11 cursor-pointer items-center rounded-lg border px-3 py-2 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
              value === option ? "border-fg bg-active font-medium" : "border-control text-muted hover:border-faint hover:text-fg",
            )}
          >
            <input type="radio" name={name} value={option} checked={value === option} onChange={() => onChange(option)} className="sr-only" />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
