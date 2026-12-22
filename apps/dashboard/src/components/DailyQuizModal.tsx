"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import type { DailyRecoveryLog, BodyZone, SorenessEntry } from "@recoveryiq/core";

interface DailyQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (log: DailyRecoveryLog) => void;
}

const QUESTIONS = [
  { id: "sleepHours", text: "How many hours did you sleep last night?", min: 4, max: 12, step: 0.5, unit: "hours", low: "4 h", high: "12 h" },
  { id: "sleepQuality", text: "How well did you sleep?", min: 1, max: 10, step: 1, unit: "/ 10", low: "Badly", high: "Very well" },
  { id: "wakeUps", text: "How many times did you wake up in the night?", min: 0, max: 5, step: 1, unit: "times", low: "None", high: "5" },
  { id: "morningEnergy", text: "How is your energy this morning?", min: 1, max: 10, step: 1, unit: "/ 10", low: "Drained", high: "Full" },
  { id: "restingHr", text: "What is your resting heart rate today?", min: 40, max: 100, step: 1, unit: "bpm", low: "40", high: "100" },
  { id: "morningFeel", text: "How does your body feel this morning?", min: 1, max: 10, step: 1, unit: "/ 10", low: "Heavy", high: "Fresh" },
  { id: "motivation", text: "How motivated are you to train today?", min: 1, max: 10, step: 1, unit: "/ 10", low: "Not at all", high: "Very" },
  { id: "stress", text: "How stressed do you feel today?", min: 1, max: 10, step: 1, unit: "/ 10", low: "Calm", high: "Overwhelmed" },
  { id: "focus", text: "How clear and focused is your mind?", min: 1, max: 10, step: 1, unit: "/ 10", low: "Foggy", high: "Sharp" },
];

const SORENESS_LEVELS = ["None", "Mild", "Moderate", "Heavy", "Severe"];

const SORENESS_ZONES: BodyZone[] = [
  "neck", "shoulders", "arms", "chest", "core", "back", "hips", "glutes", "legs", "knees", "ankles", "wrists", "elbows", "spine", "hamstrings", "quads"
];

export function DailyQuizModal({ isOpen, onClose, onSubmit }: DailyQuizModalProps) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({
    sleepHours: 8,
    sleepQuality: 7,
    wakeUps: 0,
    morningEnergy: 7,
    restingHr: 60,
    morningFeel: 7,
    motivation: 7,
    stress: 3,
    focus: 7,
  });

  const [soreness, setSoreness] = useState<Record<BodyZone, number>>(() => {
    const init: any = {};
    SORENESS_ZONES.forEach(z => { init[z] = 1; });
    return init;
  });

  const currentQuestion = QUESTIONS[step];
  const isSorenessStep = step === QUESTIONS.length;

  const handleNext = () => {
    if (step < QUESTIONS.length) {
      setStep(step + 1);
    }
  };

  const handlePrev = () => {
    if (step > 0) {
      setStep(step - 1);
    }
  };

  const handleValueChange = (val: number) => {
    setAnswers(prev => ({ ...prev, [currentQuestion.id]: val }));
  };

  const handleSorenessChange = (zone: BodyZone, val: number) => {
    setSoreness(prev => ({ ...prev, [zone]: val }));
  };

  const handleFinish = () => {
    const dateStr = new Date().toISOString().split("T")[0];
    const sorenessEntries: SorenessEntry[] = Object.entries(soreness)
      .filter(([_, rating]) => rating > 1)
      .map(([zone, rating]) => ({
        date: dateStr,
        zone: zone as BodyZone,
        rating,
      }));

    const result: DailyRecoveryLog = {
      date: dateStr,
      sleep: {
        date: dateStr,
        hours: answers.sleepHours,
        quality: answers.sleepQuality,
        wakeUps: answers.wakeUps,
        morningEnergy: answers.morningEnergy,
      },
      soreness: sorenessEntries,
      hrv: {
        date: dateStr,
        restingHeartRate: answers.restingHr,
        morningFeelScore: answers.morningFeel,
      },
      mental: {
        date: dateStr,
        motivation: answers.motivation,
        stress: answers.stress,
        confidence: 7, // default confidence
        focus: answers.focus,
      },
      trainingLoad: 5,
    };

    onSubmit(result);
    onClose();
    // Reset quiz state
    setStep(0);
  };

  const total = QUESTIONS.length + 1;

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Daily check-in"
      description={`Question ${step + 1} of ${total}`}
      footer={
        <>
          <button onClick={handlePrev} disabled={step === 0} className="btn">Back</button>
          <button onClick={onClose} className="btn ml-auto border-transparent">Skip today</button>
          {isSorenessStep ? (
            <button onClick={handleFinish} className="btn btn-primary">Save check-in</button>
          ) : (
            <button onClick={handleNext} className="btn btn-primary">Next</button>
          )}
        </>
      }
    >
      <div className="bar mb-6" aria-hidden><span style={{ width: `${((step + 1) / total) * 100}%` }} /></div>

      {isSorenessStep ? (
        <fieldset>
          <legend className="text-lg font-medium leading-snug">Where are you sore today?</legend>
          <p className="meta mt-1">Leave everything else at None.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {SORENESS_ZONES.map((zone) => (
              <label key={zone}>
                <span className="mb-1 block text-sm capitalize">{zone}</span>
                <select
                  value={soreness[zone]}
                  onChange={(e) => handleSorenessChange(zone, Number(e.target.value))}
                  className="field"
                >
                  {SORENESS_LEVELS.map((label, i) => (
                    <option key={label} value={i + 1}>{label}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <div className="min-h-44">
          <label htmlFor="quiz-range" className="block min-h-14 text-lg font-medium leading-snug">{currentQuestion.text}</label>
          <p className="num mt-3 text-3xl font-medium">
            {answers[currentQuestion.id]}
            <span className="ml-1.5 text-base text-muted">{currentQuestion.unit}</span>
          </p>
          <input
            key={currentQuestion.id}
            id="quiz-range"
            type="range"
            min={currentQuestion.min}
            max={currentQuestion.max}
            step={currentQuestion.step}
            value={answers[currentQuestion.id]}
            onChange={(e) => handleValueChange(Number(e.target.value))}
            aria-valuetext={`${answers[currentQuestion.id]} ${currentQuestion.unit}`}
            className="mt-2"
          />
          <div className="meta flex justify-between" aria-hidden>
            <span>{currentQuestion.low}</span>
            <span>{currentQuestion.high}</span>
          </div>
        </div>
      )}
    </Modal>
  );
}
