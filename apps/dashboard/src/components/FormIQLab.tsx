"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Upload, Video } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { CoachAdvice } from "@/components/CoachAdvice";
import { FormRiskAlert } from "@/components/rehab/FormRiskAlert";

interface FormAnalysis {
  overallScore: number;
  riskLevel: "low" | "moderate" | "high" | "critical";
  angles: { joint: string; angleDeg: number; status: string }[];
  cues: string[];
}

interface DetectedJoint {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  confidence: number;
}

type PoseSnapshot = Record<string, { x: number; y: number }>;

const LANDMARK_LABELS: Record<number, string> = {
  0: "nose", 1: "left_eye_inner", 2: "left_eye", 3: "left_eye_outer",
  4: "right_eye_inner", 5: "right_eye", 6: "right_eye_outer",
  7: "left_ear", 8: "right_ear", 9: "mouth_left", 10: "mouth_right",
  11: "left_shoulder", 12: "right_shoulder",
  13: "left_elbow", 14: "right_elbow", 15: "left_wrist", 16: "right_wrist",
  17: "left_pinky", 18: "right_pinky", 19: "left_index", 20: "right_index",
  21: "left_thumb", 22: "right_thumb",
  23: "left_hip", 24: "right_hip",
  25: "left_knee", 26: "right_knee", 27: "left_ankle", 28: "right_ankle",
  29: "left_heel", 30: "right_heel", 31: "left_foot_index", 32: "right_foot_index",
};

const LANDMARK_NAME_TO_INDEX: Record<string, number> = Object.fromEntries(
  Object.entries(LANDMARK_LABELS).map(([k, v]) => [v, parseInt(k)])
);

const BONES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28],
];

const BODY_LANDMARKS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

const ALL_LANDMARKS = Array.from({ length: 33 }, (_, i) => i);

const POSE_CONNECTIONS: [number, number][] = [
  [0, 11], [0, 12],
  [11, 12],
  [11, 13], [13, 15],
  [12, 14], [14, 16],
  [15, 17], [15, 19], [15, 21],
  [16, 18], [16, 20], [16, 22],
  [11, 23], [12, 24],
  [23, 24],
  [23, 25], [25, 27], [27, 29], [27, 31],
  [24, 26], [26, 28], [28, 30], [28, 32],
];

const BONE_ANGLE_MAP: Record<string, string> = {
  "11,13": "shoulder", "12,14": "shoulder",
  "13,15": "elbow", "14,16": "elbow",
  "23,25": "hip", "24,26": "hip",
  "25,27": "knee", "26,28": "knee",
  "11,23": "spine", "12,24": "spine",
  "11,12": "spine", "23,24": "spine",
};

const ANGLE_LANDMARK_TRIPLES: Record<string, [number, number, number][]> = {
  knee: [[23, 25, 27], [24, 26, 28]],
  hip: [[11, 23, 25], [12, 24, 26]],
  elbow: [[11, 13, 15], [12, 14, 16]],
  shoulder: [[0, 11, 13], [0, 12, 14]],
  spine: [[11, 12, 23], [12, 11, 24]],
  ankle: [[25, 27, 29], [26, 28, 30]],
  wrist: [[13, 15, 17], [14, 16, 18]],
};

function getBoneStatus(fromIdx: number, toIdx: number, angles: FormAnalysis["angles"]): string | null {
  const pair = [Math.min(fromIdx, toIdx), Math.max(fromIdx, toIdx)].join(",");
  const angleName = BONE_ANGLE_MAP[pair];
  if (!angleName) return null;
  const match = angles?.find((a) => a.joint.toLowerCase() === angleName);
  return match?.status ?? null;
}

function arcPath(cx: number, cy: number, x1: number, y1: number, x2: number, y2: number, r: number): string {
  const a1 = Math.atan2(y1 - cy, x1 - cx);
  const a2 = Math.atan2(y2 - cy, x2 - cx);
  let startAngle = a1;
  let endAngle = a2;
  let diff = endAngle - startAngle;
  if (diff < 0) diff += 2 * Math.PI;
  if (diff > Math.PI) {
    [startAngle, endAngle] = [endAngle, startAngle];
    diff = 2 * Math.PI - diff;
  }
  if (diff < 0.05) return "";
  const startX = cx + r * Math.cos(startAngle);
  const startY = cy + r * Math.sin(startAngle);
  const endX = cx + r * Math.cos(endAngle);
  const endY = cy + r * Math.sin(endAngle);
  const largeArc = diff > Math.PI ? 1 : 0;
  return `M ${startX} ${startY} A ${r} ${r} 0 ${largeArc} 0 ${endX} ${endY}`;
}

interface ExerciseFocus {
  landmarks: number[];
  primaryAngle: string;
  side: "left" | "right" | "both";
  label: string;
}

const EXERCISE_TO_LANDMARKS: Record<string, ExerciseFocus> = {
  "Squat": { landmarks: [23, 24, 25, 26, 27, 28], primaryAngle: "knee", side: "both", label: "Quads" },
  "Deadlift": { landmarks: [11, 12, 23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Posterior Chain" },
  "Bench Press": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "elbow", side: "both", label: "Chest" },
  "Overhead Press": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "shoulder", side: "both", label: "Shoulders" },
  "Pull-Up": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "elbow", side: "both", label: "Back" },
  "Row": { landmarks: [11, 12, 13, 14, 15, 16, 23, 24], primaryAngle: "elbow", side: "both", label: "Back" },
  "Clean & Jerk": { landmarks: [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Full Body" },
  "Snatch": { landmarks: [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Full Body" },
  "Lunge": { landmarks: [23, 24, 25, 26, 27, 28], primaryAngle: "knee", side: "both", label: "Legs" },
  "Hip Thrust": { landmarks: [11, 12, 23, 24, 25, 26], primaryAngle: "hip", side: "both", label: "Glutes" },
  "Leg Press": { landmarks: [23, 24, 25, 26, 27, 28], primaryAngle: "knee", side: "both", label: "Quads" },
  "Lat Pulldown": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "elbow", side: "both", label: "Lats" },
  "Cable Row": { landmarks: [11, 12, 13, 14, 15, 16, 23, 24], primaryAngle: "elbow", side: "both", label: "Back" },
  "Dumbbell Curl": { landmarks: [12, 14, 16], primaryAngle: "elbow", side: "right", label: "Right Biceps" },
  "Tricep Extension": { landmarks: [12, 14, 16], primaryAngle: "elbow", side: "right", label: "Right Triceps" },
  "Plank": { landmarks: [11, 12, 23, 24, 25, 26, 27, 28], primaryAngle: "spine", side: "both", label: "Core" },
  "Pallof Press": { landmarks: [11, 12, 23, 24], primaryAngle: "spine", side: "both", label: "Core" },
  "Farmers Walk": { landmarks: [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28], primaryAngle: "spine", side: "both", label: "Full Body" },
  "Box Jump": { landmarks: [23, 24, 25, 26, 27, 28], primaryAngle: "knee", side: "both", label: "Lower Body" },
  "Burpee": { landmarks: [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Full Body" },
  "Kettlebell Swing": { landmarks: [11, 12, 23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Posterior Chain" },
  "Turkish Get-Up": { landmarks: [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28], primaryAngle: "shoulder", side: "both", label: "Full Body" },
  "Push-Up": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "elbow", side: "both", label: "Chest" },
  "Dip": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "elbow", side: "both", label: "Triceps" },
  "Face Pull": { landmarks: [11, 12, 13, 14], primaryAngle: "shoulder", side: "both", label: "Rear Delts" },
  "Lateral Raise": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "shoulder", side: "both", label: "Lateral Delts" },
  "Hammer Curl": { landmarks: [12, 14, 16], primaryAngle: "elbow", side: "right", label: "Right Forearm" },
  "Romanian Deadlift": { landmarks: [23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Hamstrings" },
  "Good Morning": { landmarks: [23, 24, 25, 26], primaryAngle: "hip", side: "both", label: "Lower Back" },
  "Bulgarian Split Squat": { landmarks: [23, 24, 25, 26, 27, 28], primaryAngle: "knee", side: "both", label: "Legs" },
  "Step-Up": { landmarks: [23, 24, 25, 26, 27, 28], primaryAngle: "knee", side: "both", label: "Legs" },
  "Sprint": { landmarks: [23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Lower Body" },
  "Agility Drill": { landmarks: [23, 24, 25, 26, 27, 28], primaryAngle: "knee", side: "both", label: "Lower Body" },
  "Medicine Ball Throw": { landmarks: [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28], primaryAngle: "shoulder", side: "both", label: "Full Body" },
  "Band Pull-Apart": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "shoulder", side: "both", label: "Upper Back" },
  "Glute Bridge": { landmarks: [23, 24, 25, 26], primaryAngle: "hip", side: "both", label: "Glutes" },
  "Clamshell": { landmarks: [24, 26], primaryAngle: "hip", side: "right", label: "Hip Abductors" },
  "Side Plank": { landmarks: [12, 24, 26], primaryAngle: "spine", side: "right", label: "Obliques" },
  "Dead Bug": { landmarks: [11, 12, 13, 14, 23, 24, 25, 26], primaryAngle: "spine", side: "both", label: "Core" },
  "Bird Dog": { landmarks: [11, 12, 13, 14, 23, 24, 25, 26], primaryAngle: "spine", side: "both", label: "Core" },
  "Wall Sit": { landmarks: [23, 24, 25, 26, 27, 28], primaryAngle: "knee", side: "both", label: "Quads" },
  "Calf Raise": { landmarks: [25, 26, 27, 28], primaryAngle: "ankle", side: "both", label: "Calves" },
  "Wrist Curl": { landmarks: [14, 16], primaryAngle: "wrist", side: "right", label: "Right Forearm" },
  "Neck Flexion": { landmarks: [11, 12], primaryAngle: "spine", side: "both", label: "Neck" },
  "Zercher Squat": { landmarks: [11, 12, 23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Quads" },
  "Front Squat": { landmarks: [11, 12, 23, 24, 25, 26, 27, 28], primaryAngle: "knee", side: "both", label: "Quads" },
  "Pause Squat": { landmarks: [23, 24, 25, 26, 27, 28], primaryAngle: "knee", side: "both", label: "Quads" },
  "Deficit Deadlift": { landmarks: [11, 12, 23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Posterior Chain" },
  "Sumo Deadlift": { landmarks: [11, 12, 23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Adductors" },
  "Trap Bar Deadlift": { landmarks: [11, 12, 23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Posterior Chain" },
  "Incline Bench": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "elbow", side: "both", label: "Upper Chest" },
  "Decline Bench": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "elbow", side: "both", label: "Lower Chest" },
  "Dumbbell Bench": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "elbow", side: "both", label: "Chest" },
  "Close-Grip Bench": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "elbow", side: "both", label: "Triceps" },
  "Wide-Grip Pull-Up": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "elbow", side: "both", label: "Lats" },
  "Chin-Up": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "elbow", side: "both", label: "Biceps" },
  "Australian Row": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "elbow", side: "both", label: "Back" },
  "T-Bar Row": { landmarks: [11, 12, 13, 14, 15, 16, 23, 24], primaryAngle: "elbow", side: "both", label: "Back" },
  "Single-Arm Row": { landmarks: [11, 12, 13, 15, 23, 24, 25, 26], primaryAngle: "elbow", side: "right", label: "Right Back" },
  "Inverted Row": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "elbow", side: "both", label: "Back" },
  "Landmine Press": { landmarks: [11, 12, 13, 14, 15, 16, 23, 24], primaryAngle: "shoulder", side: "both", label: "Shoulders" },
  "Arnold Press": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "shoulder", side: "both", label: "Shoulders" },
  "Cuban Press": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "shoulder", side: "both", label: "Rotator Cuff" },
  "Push Press": { landmarks: [11, 12, 13, 14, 15, 16, 23, 24, 25, 26], primaryAngle: "shoulder", side: "both", label: "Full Body" },
  "Behind-the-Neck Press": { landmarks: [11, 12, 13, 14, 15, 16], primaryAngle: "shoulder", side: "both", label: "Shoulders" },
  "Skull Crusher": { landmarks: [12, 14, 16], primaryAngle: "elbow", side: "right", label: "Right Triceps" },
  "Overhead Tricep Extension": { landmarks: [12, 14, 16], primaryAngle: "elbow", side: "right", label: "Right Triceps" },
  "Preacher Curl": { landmarks: [12, 14, 16], primaryAngle: "elbow", side: "right", label: "Right Biceps" },
  "Spider Curl": { landmarks: [12, 14, 16], primaryAngle: "elbow", side: "right", label: "Right Biceps" },
  "Reverse Curl": { landmarks: [12, 14, 16], primaryAngle: "elbow", side: "right", label: "Right Forearm" },
  "Leg Extension": { landmarks: [23, 24, 25, 26], primaryAngle: "knee", side: "both", label: "Quads" },
  "Leg Curl": { landmarks: [23, 24, 25, 26], primaryAngle: "knee", side: "both", label: "Hamstrings" },
  "Hip Adduction": { landmarks: [23, 24, 25, 26], primaryAngle: "hip", side: "both", label: "Adductors" },
  "Hip Abduction": { landmarks: [23, 24, 25, 26], primaryAngle: "hip", side: "both", label: "Abductors" },
  "Donkey Calf Raise": { landmarks: [25, 26, 27, 28], primaryAngle: "ankle", side: "both", label: "Calves" },
  "Seated Calf Raise": { landmarks: [25, 26, 27, 28], primaryAngle: "ankle", side: "both", label: "Soleus" },
  "Hanging Leg Raise": { landmarks: [11, 12, 23, 24], primaryAngle: "spine", side: "both", label: "Lower Abs" },
  "Ab Wheel": { landmarks: [11, 12, 13, 14, 23, 24, 25, 26], primaryAngle: "spine", side: "both", label: "Core" },
  "Dragon Flag": { landmarks: [11, 12, 13, 14, 23, 24, 25, 26], primaryAngle: "spine", side: "both", label: "Full Core" },
  "Copenhagen Plank": { landmarks: [12, 24, 26], primaryAngle: "spine", side: "right", label: "Adductors" },
  "Reverse Hyper": { landmarks: [23, 24, 25, 26], primaryAngle: "hip", side: "both", label: "Lower Back" },
  "Back Extension": { landmarks: [23, 24, 25, 26], primaryAngle: "hip", side: "both", label: "Lower Back" },
  "Sled Push": { landmarks: [11, 12, 23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Full Body" },
  "Sled Pull": { landmarks: [11, 12, 23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Full Body" },
  "Prowler Sprint": { landmarks: [11, 12, 23, 24, 25, 26, 27, 28], primaryAngle: "hip", side: "both", label: "Full Body" },
  "Battle Ropes": { landmarks: [11, 12, 13, 14, 15, 16, 23, 24], primaryAngle: "shoulder", side: "both", label: "Shoulders" },
};

const SPORT_EXERCISES_MAP: Record<string, readonly string[]> = {
  "Weightlifting": ["Squat", "Deadlift", "Bench Press", "Overhead Press", "Clean & Jerk", "Snatch", "Row", "Pull-Up", "Romanian Deadlift", "Good Morning", "Lunge", "Dumbbell Curl", "Tricep Extension", "Hip Thrust", "Glute Bridge", "Front Squat", "Zercher Squat", "Pause Squat", "Sumo Deadlift", "Deficit Deadlift", "Incline Bench", "Close-Grip Bench"],
  "CrossFit": ["Squat", "Deadlift", "Bench Press", "Overhead Press", "Pull-Up", "Clean & Jerk", "Snatch", "Burpee", "Box Jump", "Kettlebell Swing", "Lunge", "Push-Up", "Row", "Medicine Ball Throw", "Front Squat", "Push Press", "Sprint"],
  "Running": ["Squat", "Lunge", "Glute Bridge", "Calf Raise", "Wall Sit", "Step-Up", "Plank", "Sprint", "Deadlift", "Romanian Deadlift", "Donkey Calf Raise"],
  "Cycling": ["Squat", "Lunge", "Wall Sit", "Glute Bridge", "Calf Raise", "Leg Extension", "Leg Curl"],
  "Swimming": ["Pull-Up", "Lat Pulldown", "Row", "Plank", "Dead Bug", "Bird Dog", "Lateral Raise", "Wide-Grip Pull-Up", "Cuban Press"],
  "Golf": ["Squat", "Deadlift", "Row", "Pallof Press", "Bird Dog", "Side Plank", "Lunge", "Hip Thrust", "Cable Row", "Reverse Hyper"],
  "Tennis": ["Sprint", "Lunge", "Agility Drill", "Medicine Ball Throw", "Lateral Raise", "Squat", "Plank", "Push-Up", "Prowler Sprint"],
  "Basketball": ["Squat", "Box Jump", "Sprint", "Lunge", "Agility Drill", "Calf Raise", "Push-Up", "Plank", "Pause Squat", "Sled Push"],
  "Soccer": ["Sprint", "Lunge", "Squat", "Agility Drill", "Calf Raise", "Glute Bridge", "Plank", "Box Jump", "Prowler Sprint", "Hip Adduction"],
  "Football": ["Squat", "Deadlift", "Bench Press", "Clean & Jerk", "Sprint", "Agility Drill", "Box Jump", "Lunge", "Pull-Up", "Trap Bar Deadlift", "Sled Push"],
  "Baseball": ["Squat", "Lunge", "Medicine Ball Throw", "Sprint", "Agility Drill", "Lateral Raise", "Row", "Overhead Press", "Landmine Press", "Cuban Press"],
  "Volleyball": ["Squat", "Box Jump", "Lunge", "Calf Raise", "Overhead Press", "Plank", "Sprint", "Push Press"],
  "Boxing": ["Sprint", "Burpee", "Push-Up", "Squat", "Plank", "Agility Drill", "Medicine Ball Throw", "Kettlebell Swing", "Battle Ropes", "Sled Push"],
  "MMA": ["Squat", "Deadlift", "Kettlebell Swing", "Turkish Get-Up", "Burpee", "Sprint", "Pull-Up", "Plank", "Battle Ropes", "Prowler Sprint"],
  "Jiu-Jitsu": ["Squat", "Deadlift", "Glute Bridge", "Turkish Get-Up", "Burpee", "Pull-Up", "Plank", "Copenhagen Plank"],
  "Yoga": ["Plank", "Side Plank", "Bird Dog", "Dead Bug", "Lunge", "Squat", "Glute Bridge", "Dragon Flag"],
  "Pilates": ["Plank", "Side Plank", "Dead Bug", "Bird Dog", "Glute Bridge", "Clamshell", "Lunge", "Squat", "Copenhagen Plank"],
  "Dance": ["Squat", "Lunge", "Plank", "Calf Raise", "Agility Drill", "Glute Bridge", "Step-Up", "Hip Adduction"],
  "Gymnastics": ["Pull-Up", "Dip", "Push-Up", "Plank", "Squat", "Lunge", "Wide-Grip Pull-Up", "Chin-Up", "Dragon Flag", "Hanging Leg Raise"],
  "Rock Climbing": ["Pull-Up", "Lat Pulldown", "Calf Raise", "Plank", "Deadlift", "Squat", "Row", "Wide-Grip Pull-Up", "Chin-Up", "Reverse Curl"],
  "Rowing": ["Deadlift", "Row", "Pull-Up", "Squat", "Plank", "Romanian Deadlift", "Glute Bridge", "T-Bar Row"],
  "Skiing": ["Squat", "Lunge", "Wall Sit", "Plank", "Deadlift", "Agility Drill", "Calf Raise", "Pause Squat"],
  "Snowboarding": ["Squat", "Lunge", "Plank", "Deadlift", "Agility Drill", "Calf Raise", "Side Plank", "Hip Abduction"],
  "Surfing": ["Plank", "Push-Up", "Squat", "Lunge", "Glute Bridge", "Bird Dog", "Cuban Press"],
  "Triathlon": ["Squat", "Deadlift", "Pull-Up", "Plank", "Sprint", "Calf Raise", "Lunge", "Romanian Deadlift"],
  "Martial Arts": ["Squat", "Lunge", "Sprint", "Agility Drill", "Plank", "Kettlebell Swing", "Burpee", "Push-Up", "Battle Ropes"],
  "Functional Training": ["Squat", "Deadlift", "Kettlebell Swing", "Turkish Get-Up", "Medicine Ball Throw", "Lunge", "Farmers Walk", "Burpee", "Sled Push", "Sled Pull"],
  "General Fitness": EXERCISES,
  "Pickleball": ["Squat", "Lunge", "Agility Drill", "Sprint", "Medicine Ball Throw", "Plank", "Calf Raise"],
  "Badminton": ["Squat", "Lunge", "Sprint", "Agility Drill", "Calf Raise", "Plank", "Lateral Raise", "Overhead Press"],
  "Rugby": ["Squat", "Deadlift", "Bench Press", "Clean & Jerk", "Sprint", "Box Jump", "Lunge", "Pull-Up", "Prowler Sprint", "Sled Push"],
  "Cricket": ["Squat", "Lunge", "Sprint", "Agility Drill", "Row", "Overhead Press", "Plank"],
  "Lacrosse": ["Sprint", "Lunge", "Squat", "Agility Drill", "Medicine Ball Throw", "Overhead Press", "Plank", "Push-Up"],
  "Fencing": ["Squat", "Lunge", "Agility Drill", "Sprint", "Calf Raise", "Plank", "Hip Adduction", "Pallof Press"],
  "Archery": ["Row", "Face Pull", "Plank", "Deadlift", "Bird Dog", "Lat Pulldown", "Band Pull-Apart"],
  "Powerlifting": ["Squat", "Deadlift", "Bench Press", "Pause Squat", "Sumo Deadlift", "Close-Grip Bench", "Leg Press", "Calf Raise"],
  "Strongman": ["Deadlift", "Squat", "Farmers Walk", "Sled Push", "Sled Pull", "Overhead Press", "Clean & Jerk", "Turkish Get-Up", "Prowler Sprint", "Battle Ropes"],
  "Calisthenics": ["Push-Up", "Pull-Up", "Dip", "Plank", "Squat", "Lunge", "Chin-Up", "Wide-Grip Pull-Up", "Australian Row", "Inverted Row", "Hanging Leg Raise", "Ab Wheel"],
  "Parkour": ["Squat", "Lunge", "Box Jump", "Sprint", "Burpee", "Plank", "Push-Up", "Step-Up", "Agility Drill"],
  "Skating": ["Squat", "Lunge", "Wall Sit", "Glute Bridge", "Side Plank", "Calf Raise", "Hip Adduction", "Hip Abduction"],
  "Kayaking": ["Row", "Lat Pulldown", "Pull-Up", "Plank", "Dead Bug", "Bird Dog", "Cable Row", "Face Pull"],
  "Rafting": ["Row", "Pull-Up", "Deadlift", "Plank", "Shoulder Press", "Lunge"],
  "Hiking": ["Squat", "Lunge", "Step-Up", "Calf Raise", "Deadlift", "Glute Bridge", "Wall Sit", "Seated Calf Raise"],
  "Mountaineering": ["Squat", "Lunge", "Step-Up", "Deadlift", "Calf Raise", "Plank", "Wall Sit", "Donkey Calf Raise"],
  "Sprinting": ["Sprint", "Prowler Sprint", "Squat", "Lunge", "Deadlift", "Calf Raise", "Glute Bridge", "Hip Thrust"],
  "Ultra-running": ["Squat", "Lunge", "Wall Sit", "Glute Bridge", "Calf Raise", "Seated Calf Raise", "Plank", "Dead Bug"],
  "Biathlon": ["Squat", "Deadlift", "Pull-Up", "Plank", "Sprint", "Calf Raise", "Row", "Romanian Deadlift"],
  "Walking": ["Squat", "Lunge", "Glute Bridge", "Calf Raise", "Step-Up", "Wall Sit", "Plank"],
  "Kickboxing": ["Sprint", "Burpee", "Squat", "Lunge", "Push-Up", "Plank", "Agility Drill", "Battle Ropes"],
  "Capoeira": ["Squat", "Lunge", "Plank", "Side Plank", "Push-Up", "Agility Drill", "Bird Dog", "Calf Raise"],
};

import { SPORTS, EXERCISES } from "@/lib/athlete-data";
import type { Sport, Exercise } from "@/lib/athlete-data";
import { cn } from "@/lib/utils";

type InputMode = "camera" | "upload";
type CameraState = "off" | "starting" | "on" | "blocked";

export function FormIQLab({
  sport: initialSport,
  exercise: initialExercise,
}: {
  sport?: Sport;
  exercise?: Exercise;
}) {
  const [sport, setSport] = useState<Sport>(initialSport && SPORTS.includes(initialSport) ? initialSport : "General Fitness");
  const [exercise, setExercise] = useState<Exercise>(initialExercise ?? "Squat");
  const [mode, setMode] = useState<InputMode>("camera");
  const [cameraState, setCameraState] = useState<CameraState>("off");
  const [aspect, setAspect] = useState(4 / 3);
  const [detectedJoints, setJoints] = useState<DetectedJoint[]>([]);
  const [analysis, setAnalysis] = useState<FormAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [detectorReady, setDetectorReady] = useState(false);
  const [showAllLandmarks, setShowAllLandmarks] = useState(false);
  const [showTrail, setShowTrail] = useState(false);
  const [mirrored, setMirrored] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [poseHistory, setPoseHistory] = useState<PoseSnapshot[]>([]);

  const filteredExercises = useMemo(() => {
    return (SPORT_EXERCISES_MAP[sport] ?? EXERCISES) as readonly string[];
  }, [sport]);

  useEffect(() => {
    if (!filteredExercises.includes(exercise)) {
      setExercise(filteredExercises[0] as Exercise);
    }
  }, [sport, filteredExercises, exercise]);

  const exerciseFocus = EXERCISE_TO_LANDMARKS[exercise] ?? {
    landmarks: BODY_LANDMARKS,
    primaryAngle: "hip",
    side: "both" as const,
    label: "Full Body",
  };

  const activeLandmarkSet = new Set(exerciseFocus.landmarks);

  // Landmarks arrive as percentages of the frame; scale x so the overlay keeps the video's proportions.
  const frameWidth = 100 * aspect;
  const toFrameX = (x: number) => {
    const scaled = x * aspect;
    return mode === "camera" && mirrored ? frameWidth - scaled : scaled;
  };
  const joints = detectedJoints.map((j) => ({ ...j, x: toFrameX(j.x) }));

  const visibleJoints = joints.filter((j) => {
    const idx = LANDMARK_NAME_TO_INDEX[j.id];
    return idx !== undefined && activeLandmarkSet.has(idx);
  });

  const visibleJointMap = new Map(visibleJoints.map((j) => [j.id, j]));

  interface FilteredBone {
    fromIdx: number;
    toIdx: number;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }

  const filteredBones: FilteredBone[] = BONES
    .filter(([i, j]) => activeLandmarkSet.has(i) && activeLandmarkSet.has(j))
    .map(([i, j]) => {
      const nameA = LANDMARK_LABELS[i];
      const nameB = LANDMARK_LABELS[j];
      const a = visibleJointMap.get(nameA);
      const b = visibleJointMap.get(nameB);
      if (!a || !b || a.confidence < 0.3 || b.confidence < 0.3) return null;
      return { fromIdx: i, toIdx: j, x1: a.x, y1: a.y, x2: b.x, y2: b.y };
    })
    .filter(Boolean) as FilteredBone[];

  const anglesToShow = useMemo(() => {
    if (!analysis?.angles) return [];
    const primary = analysis.angles.find(
      (a) => a.joint.toLowerCase() === exerciseFocus.primaryAngle.toLowerCase()
    );
    const others = analysis.angles.filter(
      (a) => a.joint.toLowerCase() !== exerciseFocus.primaryAngle.toLowerCase()
    ).slice(0, 2);
    return [primary, ...others].filter(Boolean) as FormAnalysis["angles"];
  }, [analysis, exerciseFocus]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const captureRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const landmarkerRef = useRef<any>(null);
  const animFrameRef = useRef<number>(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastDetectRef = useRef(0);
  const lastCueRef = useRef<string>("");
  const lastCueTimeRef = useRef(0);
  const analyzingRef = useRef(false);
  const cameraRequestRef = useRef(0);
  const fileUrlRef = useRef<string | null>(null);
  const exerciseRef = useRef<string>(exercise);
  exerciseRef.current = exercise;

  const showVideo = (mode === "camera" && cameraState === "on") || (mode === "upload" && videoReady);
  const showSkeleton = showVideo;

  const stopDetection = useCallback(() => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    animFrameRef.current = 0;
  }, []);

  const estimatePose = useCallback(async () => {
    const video = videoRef.current;
    const landmarker = landmarkerRef.current;
    if (!video || !landmarker || video.readyState < 2) return;

    try {
      const now = performance.now();
      if (now - lastDetectRef.current < 80) return;
      lastDetectRef.current = now;

      const result = landmarker.detectForVideo(video, now);
      if (!result?.landmarks?.length) return;

      const lm = result.landmarks[0];

      const detected: DetectedJoint[] = ALL_LANDMARKS
        .filter((i) => lm[i] && (lm[i].visibility ?? 1) > 0.4)
        .map((i) => ({
          id: LANDMARK_LABELS[i] || `lm_${i}`,
          name: LANDMARK_LABELS[i] || `LM${i}`,
          x: lm[i].x * 100,
          y: lm[i].y * 100,
          z: lm[i].z ?? 0,
          confidence: lm[i].visibility ?? 0.5,
        }));
      if (detected.length > 0) {
        setJoints(detected);
        const snapshot: PoseSnapshot = {};
        for (const j of detected) snapshot[j.id] = { x: j.x, y: j.y };
        setPoseHistory((prev) => {
          const next = [...prev, snapshot];
          if (next.length > 30) next.splice(0, next.length - 30);
          return next;
        });
      }
    } catch {
    }
  }, []);

  const detectLoop = useCallback(() => {
    estimatePose().then(() => {
      animFrameRef.current = requestAnimationFrame(detectLoop);
    });
  }, [estimatePose]);

  const captureAndAnalyze = useCallback(async () => {
    const video = videoRef.current;
    const canvas = captureRef.current;
    if (!video || !canvas || video.readyState < 2 || analyzingRef.current) return;

    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, 320, 240);
    const base64 = canvas.toDataURL("image/jpeg", 0.6).split(",")[1];
    if (!base64) return;

    analyzingRef.current = true;
    setLoading(true);
    try {
      const resp = await fetch("/api/analyze-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, exerciseName: exerciseRef.current }),
      });
      if (!resp.ok) throw new Error("Request failed");
      const data: FormAnalysis = await resp.json();
      if (data && data.overallScore !== undefined) setAnalysis(data);
      setError(null);
    } catch {
      setError("The last frame couldn't be scored. The AI service may be busy or out of credit. Trying again every few seconds.");
    } finally {
      analyzingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      stopDetection();
      if (landmarkerRef.current) landmarkerRef.current.close();
    };
  }, [stopDetection]);

  useEffect(() => {
    if (!showVideo || !videoReady) return;
    let cancelled = false;

    (async () => {
      try {
        const { PoseLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
        if (cancelled) return;

        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm"
        );
        if (cancelled) return;

        const landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numPoses: 1,
        });
        if (cancelled) { landmarker.close(); return; }

        landmarkerRef.current = landmarker;
        setDetectorReady(true);

        captureAndAnalyze();
        intervalRef.current = setInterval(captureAndAnalyze, 3000);
        animFrameRef.current = requestAnimationFrame(detectLoop);
      } catch {
        if (!cancelled) setError("The pose detector didn't load, so joints can't be tracked. Check your connection and start again.");
      }
    })();

    return () => {
      cancelled = true;
      stopDetection();
      if (landmarkerRef.current) {
        landmarkerRef.current.close();
        landmarkerRef.current = null;
      }
      setDetectorReady(false);
    };
  }, [showVideo, videoReady, captureAndAnalyze, detectLoop, stopDetection]);

  const stopStream = useCallback(() => {
    cameraRequestRef.current++;
    const video = videoRef.current;
    const stream = video?.srcObject as MediaStream | null | undefined;
    stream?.getTracks().forEach((t) => t.stop());
    if (video) video.srcObject = null;
  }, []);

  const startCamera = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState("blocked");
      return;
    }
    setCameraState("starting");
    const request = ++cameraRequestRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
      if (request !== cameraRequestRef.current || !videoRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      videoRef.current.srcObject = stream;
      setCameraState("on");
    } catch {
      if (request === cameraRequestRef.current) setCameraState("blocked");
    }
  };

  useEffect(() => {
    const video = videoRef.current;
    return () => {
      cameraRequestRef.current++;
      (video?.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
      if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    if (!audioEnabled) {
      window.speechSynthesis?.cancel();
      return;
    }
    if (!analysis?.cues?.length) return;
    const firstCue = analysis.cues[0];
    const now = Date.now();
    if (firstCue === lastCueRef.current && now - lastCueTimeRef.current < 10000) return;
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(firstCue);
    utterance.rate = 0.8;
    utterance.volume = 0.7;
    const voices = window.speechSynthesis.getVoices();
    const calmVoice = voices.find((v) => v.name.includes("Google US English") || v.name.includes("Samantha") || v.name.includes("Female"));
    if (calmVoice) utterance.voice = calmVoice;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    lastCueRef.current = firstCue;
    lastCueTimeRef.current = now;
  }, [audioEnabled, analysis]);

  const resetSession = () => {
    stopStream();
    setCameraState("off");
    setError(null);
    setFileName(null);
    setVideoReady(false);
    setAnalysis(null);
    setJoints([]);
    setPoseHistory([]);
    if (videoRef.current) {
      videoRef.current.removeAttribute("src");
      videoRef.current.load();
    }
    if (fileUrlRef.current) {
      URL.revokeObjectURL(fileUrlRef.current);
      fileUrlRef.current = null;
    }
  };

  const handleModeChange = (m: InputMode) => {
    if (m === mode) return;
    resetSession();
    setMode(m);
  };

  const handleFile = (file: File | null) => {
    if (!file || !videoRef.current) return;
    resetSession();
    if (!file.type.startsWith("video/")) {
      setError("That file isn't a video. Choose an MP4, MOV or WebM.");
      return;
    }
    setFileName(file.name);
    fileUrlRef.current = URL.createObjectURL(file);
    videoRef.current.src = fileUrlRef.current;
    videoRef.current.load();
  };

  const handleVideoReady = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.videoWidth && video.videoHeight) setAspect(video.videoWidth / video.videoHeight);
    setVideoReady(true);
    video.play().catch(() => {});
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    handleFile(e.dataTransfer.files[0] ?? null);
  };



  const score = analysis?.overallScore ?? null;
  const risk = analysis?.riskLevel ?? null;
  const cues = Array.isArray(analysis?.cues) ? analysis.cues : [];
  const status = !showVideo ? null
    : loading ? "Scoring this frame…"
    : detectorReady ? "Tracking"
    : error ? null
    : "Loading the pose detector…";

  return (
    <>
      <PageHeader title="Form IQ" description="Film a lift and get a form score, joint angles and cues every few seconds." />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="panel p-3 sm:p-4" aria-label="Video">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="segmented bg-background" role="group" aria-label="Video source">
              <button onClick={() => handleModeChange("camera")} aria-pressed={mode === "camera"}>Camera</button>
              <button onClick={() => handleModeChange("upload")} aria-pressed={mode === "upload"}>Upload</button>
            </div>
            {showVideo && (
              <button onClick={resetSession} className="btn">{mode === "camera" ? "Stop camera" : "Choose another video"}</button>
            )}
          </div>

          <div className="relative flex min-h-64 items-center justify-center overflow-hidden rounded-lg bg-black">
            <div
              className={showVideo ? "relative" : "hidden"}
              style={{ aspectRatio: aspect, width: `min(100%, calc(70dvh * ${aspect}))` }}
            >
              <video
                ref={videoRef}
                className={cn("absolute inset-0 h-full w-full", mode === "camera" && mirrored && "-scale-x-100")}
                playsInline
                muted
                autoPlay
                loop
                onLoadedData={handleVideoReady}
                onError={() => {
                  if (mode === "upload" && fileUrlRef.current) {
                    resetSession();
                    setError("This browser can't play that video. Try an MP4 or WebM.");
                  }
                }}
              />
              {showVideo && joints.length > 0 && (
                <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${frameWidth} 100`} aria-hidden>
                  {showAllLandmarks && POSE_CONNECTIONS.map(([from, to]) => {
                    const a = joints.find((j) => j.id === LANDMARK_LABELS[from]);
                    const b = joints.find((j) => j.id === LANDMARK_LABELS[to]);
                    if (!a || !b) return null;
                    return <line key={`${from}-${to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--teal-light)" strokeWidth={0.3} opacity={0.6} />;
                  })}

                  {showTrail && poseHistory.map((snapshot, frame) =>
                    exerciseFocus.landmarks.map((landmark) => {
                      const point = snapshot[LANDMARK_LABELS[landmark]];
                      if (!point) return null;
                      const age = poseHistory.length - 1 - frame;
                      return (
                        <circle
                          key={`${frame}-${landmark}`}
                          cx={toFrameX(point.x)}
                          cy={point.y}
                          r={0.6}
                          fill="var(--accent)"
                          opacity={Math.exp(-age * 0.1)}
                        />
                      );
                    }),
                  )}

                  {filteredBones.map((bone) => (
                    <line
                      key={`${bone.fromIdx}-${bone.toIdx}`}
                      x1={bone.x1} y1={bone.y1} x2={bone.x2} y2={bone.y2}
                      stroke={statusColor(analysis ? getBoneStatus(bone.fromIdx, bone.toIdx, analysis.angles) : null)}
                      strokeWidth={0.9}
                      strokeLinecap="round"
                    />
                  ))}

                  {(showAllLandmarks ? joints : visibleJoints).map((j) => (
                    <circle key={j.id} cx={j.x} cy={j.y} r={visibleJointMap.has(j.id) ? 1.2 : 0.6} fill="#fff" opacity={j.confidence < 0.5 ? 0.5 : 1} />
                  ))}

                  {anglesToShow.map((angle) =>
                    ANGLE_LANDMARK_TRIPLES[angle.joint.toLowerCase()]?.map(([outerA, center, outerB]) => {
                      const byIndex = (i: number) => joints.find((j) => j.id === LANDMARK_LABELS[i]);
                      const a = byIndex(outerA);
                      const c = byIndex(center);
                      const b = byIndex(outerB);
                      if (!a || !b || !c) return null;
                      return (
                        <path
                          key={`${angle.joint}-${center}`}
                          d={arcPath(c.x, c.y, a.x, a.y, b.x, b.y, 5)}
                          fill="none"
                          stroke={statusColor(angle.status)}
                          strokeWidth={0.6}
                        />
                      );
                    }),
                  )}
                </svg>
              )}
            </div>
            <canvas ref={captureRef} className="hidden" />

            {!showVideo && mode === "camera" && (
              <div className="max-w-md px-4 py-10 text-center">
                <Video className="mx-auto size-6 text-muted" strokeWidth={1.5} aria-hidden />
                <p className="mt-3 text-base font-medium">
                  {cameraState === "blocked" ? "The camera isn't available" : "Stand back so your whole body fits"}
                </p>
                <p className="mt-1 text-muted">
                  {cameraState === "blocked"
                    ? "Allow camera access in your browser settings and try again, or upload a video."
                    : "While the camera is on, a still is sent to the AI service every 3 seconds to be scored."}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button onClick={startCamera} disabled={cameraState === "starting"} className="btn btn-primary">
                    {cameraState === "starting" ? "Starting…" : cameraState === "blocked" ? "Try again" : "Start camera"}
                  </button>
                  {cameraState === "blocked" && <button onClick={() => handleModeChange("upload")} className="btn">Upload a video</button>}
                </div>
              </div>
            )}

            {!showVideo && mode === "upload" && (
              <div
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                className="flex w-full flex-col items-center rounded-lg border border-dashed border-control px-4 py-12 text-center"
              >
                <Upload className="size-6 text-muted" strokeWidth={1.5} aria-hidden />
                <p className="mt-3 text-base font-medium">{fileName ? `Opening ${fileName}…` : "Drop a video of one lift here"}</p>
                <p className="mt-1 text-muted">MP4, MOV or WebM. A still is sent to the AI service every 3 seconds.</p>
                <button onClick={() => fileInputRef.current?.click()} className="btn btn-primary mt-5">Choose a video</button>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              aria-label="Video file"
              onChange={(e) => {
                handleFile(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
          </div>

          <div className="mt-3 flex min-h-10 flex-wrap items-center gap-2">
            {showVideo && (
              <>
                <Toggle on={showAllLandmarks} onClick={() => setShowAllLandmarks((p) => !p)}>All joints</Toggle>
                <Toggle on={showTrail} onClick={() => setShowTrail((p) => !p)}>Trail</Toggle>
                {mode === "camera" && <Toggle on={mirrored} onClick={() => setMirrored((p) => !p)}>Mirror</Toggle>}
              </>
            )}
            <Toggle on={audioEnabled} onClick={() => setAudioEnabled((p) => !p)}>{speaking ? "Speaking…" : "Read cues aloud"}</Toggle>
            <span role="status" className="meta ml-auto">{status}</span>
          </div>
          {error && <p role="alert" className="notice notice-bad mt-3">{error}</p>}
        </section>

        <div className="grid gap-4">
          <section className="panel grid gap-4">
            <label>
              <span className="field-label">Exercise</span>
              <select value={exercise} onChange={(e) => setExercise(e.target.value as Exercise)} className="field">
                {filteredExercises.map((ex) => <option key={ex} value={ex}>{ex}</option>)}
              </select>
            </label>
            <label>
              <span className="field-label">Sport</span>
              <select value={sport} onChange={(e) => setSport(e.target.value as Sport)} className="field">
                {SPORTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </section>

          <section className="panel">
            <h2 className="section-title">Form score</h2>
            <p className="num mt-2 text-4xl font-medium">
              {score ?? <span className="text-faint">–</span>}
              <span className="ml-1.5 text-lg text-muted">/ 100</span>
            </p>
            <div className="bar mt-3" aria-hidden><span style={{ width: `${score ?? 0}%` }} /></div>
            <dl className="rows mt-4">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-muted">Injury risk</dt>
                <dd>
                  {risk
                    ? <span className={cn("tag capitalize", risk === "low" ? "tag-good" : risk === "moderate" ? "tag-warn" : "tag-bad")}>{risk}</span>
                    : <span className="text-faint">–</span>}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-muted">Joints in view</dt>
                <dd className="num">
                  {joints.length > 0 ? `${visibleJoints.length} of ${exerciseFocus.landmarks.length}` : <span className="text-faint">–</span>}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
        <section className="panel">
          <h2 className="section-title">Cues</h2>
          {cues.length > 0 ? (
            <ul className="rows mt-2 text-base">
              {cues.map((cue, i) => <li key={i} className="py-2.5">{cue}</li>)}
            </ul>
          ) : (
            <p className="empty mt-4">What to change on your next rep shows up here.</p>
          )}
        </section>
        <FormRiskAlert analysis={analysis} exerciseName={exercise} />
      </div>

      <div className="mt-4">
        <CoachAdvice context={`form-analysis, exercise: ${exercise}`} placeholder={`Ask about your ${exercise.toLowerCase()}`} />
      </div>
    </>
  );
}

function statusColor(status: string | null): string {
  if (status === "warning") return "var(--warning)";
  if (status === "poor" || status === "critical") return "var(--danger)";
  return "var(--accent)";
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={on} className={cn("btn px-3", on ? "border-fg bg-active" : "text-muted")}>
      {children}
    </button>
  );
}
