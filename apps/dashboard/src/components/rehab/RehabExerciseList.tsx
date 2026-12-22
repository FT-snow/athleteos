"use client";
import { useState } from "react";

interface RehabExercise {
  name: string;
  description: string;
  sets: number;
  reps: number;
  frequency: string;
}

export function RehabExerciseList({ exercises, phase }: { exercises: RehabExercise[]; phase: string }) {
  const [completed, setCompleted] = useState<Set<string>>(new Set());

  const toggle = (name: string) => {
    const next = new Set(completed);
    if (next.has(name)) next.delete(name); else next.add(name);
    setCompleted(next);
  };

  return (
    <section className="panel">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="section-title">Exercises, {phase.replaceAll("-", " ")} phase</h3>
        {exercises.length > 0 && <span className="num whitespace-nowrap text-muted">{completed.size} of {exercises.length} done</span>}
      </div>
      {exercises.length === 0 ? (
        <p className="empty mt-4">This protocol lists no exercises for the {phase.replaceAll("-", " ")} phase.</p>
      ) : (
        <ul className="rows mt-2">
          {exercises.map((ex) => (
            <li key={ex.name}>
              <label className="-mx-2 flex cursor-pointer items-start gap-3 rounded-lg px-2 py-3 hover:bg-raised">
                <input
                  type="checkbox"
                  checked={completed.has(ex.name)}
                  onChange={() => toggle(ex.name)}
                  className="mt-0.5 size-5 flex-none accent-[var(--accent)]"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="font-medium">{ex.name}</span>
                    <span className="num text-muted">{ex.sets} × {ex.reps}, {ex.frequency}</span>
                  </span>
                  <span className="meta block">{ex.description}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
