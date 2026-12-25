import type { AppLanguageCode } from "./languages";

export type ActiveTab = "vyayam" | "aahar" | "sankalp";

export type ExerciseMotion =
  | "dand"
  | "baithak"
  | "surya"
  | "plank"
  | "stretch"
  | "jacks";

export interface WorkoutMove {
  id: string;
  name: string;
  sanskritName: string;
  durationSec: number;
  repsHint: string;
  cue: string;
  motion: ExerciseMotion;
  lowImpactSafe: boolean;
}

export interface WorkoutSafetyAudit {
  injuryOrPainDetected: boolean;
  injuryProb: number;
  energyScore: number; // 0..4 from Prism (displayed 1..5)
  energyLabel: string;
  recommendedStyle: "dand_baithak" | "surya_namaskar" | "hostel_hiit" | "gentle_mobility" | "other";
  safeToProceed: boolean;
  unavailable?: boolean;
}

export interface GeneratedWorkout {
  id: string;
  title: string;
  guruIntro: string;
  languageCode: AppLanguageCode;
  totalMinutes: number;
  adaptedForPain: boolean;
  safetyNote: string;
  moves: WorkoutMove[];
  audit: WorkoutSafetyAudit;
  guruOutro: string;
}

export interface ThaliItem {
  name: string;
  portion: string;
  proteinGrams: number;
  carbsGrams: number;
  caloriesEst: number;
  category: "protein" | "carb" | "veg" | "fat_sweet";
}

export interface MealAudit {
  proteinScore: number; // 0..4 from Prism (displayed 1..5)
  proteinLabel: string;
  balancedPlate: boolean;
  balancedProb: number;
  safeAdvice: boolean;
  unavailable?: boolean;
}

export interface MealAnalysis {
  id: string;
  createdAt: string;
  languageCode: AppLanguageCode;
  sourceMode: "voice" | "photo" | "preset" | "typed";
  inputSummary: string;
  items: ThaliItem[];
  totalProteinGrams: number;
  totalCarbsGrams: number;
  totalCaloriesEst: number;
  guruVerdict: string;
  indianProteinSwap: string;
  swapProteinBoostGrams: number;
  audit: MealAudit;
}

export interface DailySankalpState {
  dateKey: string;
  streakDays: number;
  workoutsCompleted: number;
  totalWorkoutMinutes: number;
  waterGlasses: number;
  proteinTargetGrams: number;
  meals: MealAnalysis[];
  lastWorkoutTitle?: string;
}

export interface BudgetSnapshot {
  spentTodayInr: number;
  dailyCapInr: number;
  remainingInr: number;
  callsToday: number;
}
