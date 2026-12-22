"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { useConvexAuth } from "@convex-dev/auth/react";
import { AppShell, PageSkeleton } from "@/components/AppShell";
import { TodayView } from "@/components/TodayView";
import { FormIQLab } from "@/components/FormIQLab";
import { RehabExplorer } from "@/components/RehabExplorer";
import { RecoveryHub } from "@/components/RecoveryHub";
import { SettingsPanel } from "@/components/SettingsPanel";
import { DailyQuizModal } from "@/components/DailyQuizModal";
import { ProfileSetupModal } from "@/components/ProfileSetupModal";
import { SleepView } from "@/components/sleep/SleepView";
import { NutriSyncView } from "@/components/NutriSyncView";
import { AICoachView } from "@/components/AICoachView";
import { ProfileDashboard } from "@/components/ProfileDashboard";
import { getLatestQuizLog } from "@/lib/quiz-data";
import { addDurationLog } from "@/lib/sleep-storage";
import { hasProfile, saveProfile, type ProfileData } from "@/lib/profile-storage";
import { VIEWS, parseView } from "@/lib/views";
import type { DailyRecoveryLog } from "@recoveryiq/core";
import type { Sport, Muscle, Exercise } from "@/lib/athlete-data";

function getTodayStr() {
  return new Date().toISOString().split("T")[0];
}

function hasQuizBeenDoneToday(): boolean {
  try { return localStorage.getItem(`quiz_${getTodayStr()}`) === "done"; }
  catch { return false; }
}

function hasLogForToday(): boolean {
  return getLatestQuizLog()?.date === getTodayStr();
}

function markQuizDone() {
  try { localStorage.setItem(`quiz_${getTodayStr()}`, "done"); } catch {}
}

function getStoredAthleteId(): string {
  try {
    let id = localStorage.getItem("athlete_id");
    if (!id) {
      id = `athlete-${Date.now().toString(36)}`;
      localStorage.setItem("athlete_id", id);
    }
    return id;
  } catch { return "athlete-1"; }
}

function getStoredSport(): Sport {
  try { return (localStorage.getItem("athlete_sport") as Sport) || "General Fitness"; }
  catch { return "General Fitness"; }
}

function getStoredMuscle(): Muscle {
  try { return (localStorage.getItem("athlete_muscle") as Muscle) || "Full Body"; }
  catch { return "Full Body"; }
}

function getStoredExercise(): Exercise {
  try { return (localStorage.getItem("athlete_exercise") as Exercise) || "Squat"; }
  catch { return "Squat"; }
}

export default function Home() {
  return (
    <Suspense>
      <Dashboard />
    </Suspense>
  );
}

function Dashboard() {
  const view = parseView(useSearchParams().get("view"));
  const { isAuthenticated, isLoading } = useConvexAuth();
  const [showQuiz, setShowQuiz] = useState(false);
  const [showProfileSetup, setShowProfileSetup] = useState(false);
  const [athleteId, setAthleteId] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [sport, setSport] = useState<Sport>("General Fitness");
  const [muscle, setMuscle] = useState<Muscle>("Full Body");
  const [exercise, setExercise] = useState<Exercise>("Squat");

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      window.location.href = "/login";
    }
  }, [isLoading, isAuthenticated]);

  useEffect(() => {
    document.title = view === "home" ? "AthleteOS" : `${VIEWS[view].label} · AthleteOS`;
  }, [view]);

  const handleQuizSubmit = useCallback((log: DailyRecoveryLog) => {
    markQuizDone();
    setShowQuiz(false);
    setRefreshKey((k) => k + 1);

    // Save sleep data to localStorage so SleepStats/SleepView can read it
    try {
      addDurationLog(log.date, log.sleep.hours, log.sleep.quality);
    } catch {}

    // Save full quiz log to localStorage for other views (Recovery, AI Coach)
    try {
      const existing = JSON.parse(localStorage.getItem("athleteos_quiz_logs") || "[]");
      const others = existing.filter((l: { date: string }) => l.date !== log.date);
      others.unshift({
        date: log.date,
        sleepHours: log.sleep.hours,
        sleepQuality: log.sleep.quality,
        wakeUps: log.sleep.wakeUps,
        morningEnergy: log.sleep.morningEnergy,
        restingHr: log.hrv.restingHeartRate,
        morningFeel: log.hrv.morningFeelScore,
        motivation: log.mental.motivation,
        stress: log.mental.stress,
        focus: log.mental.focus,
        soreness: log.soreness.map((s) => ({ zone: s.zone, rating: s.rating })),
        trainingLoad: log.trainingLoad,
      });
      localStorage.setItem("athleteos_quiz_logs", JSON.stringify(others.slice(0, 90)));
    } catch {}

    const athleteId = getStoredAthleteId();
    try {
      fetch("/api/log-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          athleteId,
          date: log.date,
          sleepHours: log.sleep.hours,
          sleepQuality: log.sleep.quality,
          wakeUps: log.sleep.wakeUps,
          morningEnergy: log.sleep.morningEnergy,
          restingHr: log.hrv.restingHeartRate,
          morningFeel: log.hrv.morningFeelScore,
          motivation: log.mental.motivation,
          stress: log.mental.stress,
          focus: log.mental.focus,
          soreness: log.soreness.map((s) => ({ zone: s.zone, rating: s.rating })),
          trainingLoad: log.trainingLoad,
        }),
      }).catch(() => {});
    } catch {}
  }, []);

  const handleProfileComplete = useCallback((profile: ProfileData) => {
    saveProfile(profile);
    setShowProfileSetup(false);
    try {
      localStorage.setItem("athlete_sport", profile.sport);
      localStorage.setItem("athlete_name", profile.name);
      localStorage.setItem("athlete_username", profile.username);
    } catch {}
    setSport(profile.sport as Sport);
    const quizDone = hasQuizBeenDoneToday();
    if (!quizDone && !hasLogForToday()) {
      try { sessionStorage.setItem("quiz_shown_this_session", "true"); } catch {}
      setShowQuiz(true);
    }
  }, []);

  const handleQuizSkip = useCallback(() => {
    markQuizDone();
    setShowQuiz(false);
  }, []);

  useEffect(() => {
    const id = getStoredAthleteId();
    setAthleteId(id);
    const profileDone = hasProfile();

    const justLoggedIn = typeof window !== "undefined" && window.location.search === "?login=new";
    if (justLoggedIn) {
      try { localStorage.removeItem(`quiz_${getTodayStr()}`); } catch {}
      window.history.replaceState(null, "", "/");
    }

    if (!profileDone) {
      setShowProfileSetup(true);
    } else {
      const quizShownThisSession = typeof window !== "undefined" && sessionStorage.getItem("quiz_shown_this_session");
      const quizDone = hasQuizBeenDoneToday();

      if (!quizDone && !quizShownThisSession && !hasLogForToday()) {
        setShowQuiz(true);
        try { sessionStorage.setItem("quiz_shown_this_session", "true"); } catch {}
      }
    }
    setSport(getStoredSport());
    setMuscle(getStoredMuscle());
    setExercise(getStoredExercise());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem("athlete_sport", sport); } catch {}
  }, [sport, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem("athlete_muscle", muscle); } catch {}
  }, [muscle, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem("athlete_exercise", exercise); } catch {}
  }, [exercise, hydrated]);

  if (isLoading || !isAuthenticated || !hydrated) {
    return (
      <AppShell view={view}>
        <PageSkeleton />
      </AppShell>
    );
  }

  return (
    <AppShell view={view}>
      <ProfileSetupModal
        isOpen={showProfileSetup}
        athleteId={athleteId}
        onComplete={handleProfileComplete}
      />
      <DailyQuizModal
        isOpen={showQuiz}
        onClose={handleQuizSkip}
        onSubmit={handleQuizSubmit}
      />

      {view === "home" && <TodayView onCheckIn={() => setShowQuiz(true)} refreshKey={refreshKey} />}
      {view === "profile" && <ProfileDashboard />}
      {view === "formiq" && <FormIQLab sport={sport} exercise={exercise} />}
      {view === "sleep" && <SleepView />}
      {view === "nutrisync" && <NutriSyncView />}
      {view === "aicoach" && <AICoachView />}
      {view === "rehab" && <RehabExplorer sport={sport} muscle={muscle} />}
      {view === "recovery" && <RecoveryHub sport={sport} onCheckIn={() => setShowQuiz(true)} refreshKey={refreshKey} />}
      {view === "settings" && <SettingsPanel />}
    </AppShell>
  );
}
