import { Activity, Apple, Brain, HeartPulse, Moon, Settings, Sun, User, Video, type LucideIcon } from "lucide-react";

export type View = "home" | "profile" | "formiq" | "rehab" | "recovery" | "sleep" | "nutrisync" | "aicoach" | "settings";

export const VIEWS: Record<View, { label: string; icon: LucideIcon }> = {
  home: { label: "Today", icon: Sun },
  sleep: { label: "Sleep", icon: Moon },
  nutrisync: { label: "NutriSync", icon: Apple },
  recovery: { label: "Recovery", icon: HeartPulse },
  rehab: { label: "Rehab", icon: Activity },
  formiq: { label: "Form IQ", icon: Video },
  aicoach: { label: "AI Coach", icon: Brain },
  profile: { label: "Profile", icon: User },
  settings: { label: "Settings", icon: Settings },
};

export const NAV_GROUPS: { label?: string; views: View[] }[] = [
  { views: ["home"] },
  { label: "Track", views: ["sleep", "nutrisync", "recovery", "rehab"] },
  { label: "Train", views: ["formiq", "aicoach"] },
];

export function viewHref(view: View): string {
  return view === "home" ? "/" : `/?view=${view}`;
}

export function parseView(value: string | null): View {
  return value && value in VIEWS ? (value as View) : "home";
}
