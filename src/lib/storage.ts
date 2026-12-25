import type { DailySankalpState, MealAnalysis } from "./types";

const STORAGE_KEY = "vyayamshala_sankalp_v1";

export function getTodayIstKey(): string {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

export function createEmptySankalp(): DailySankalpState {
  return {
    dateKey: getTodayIstKey(),
    streakDays: 1,
    workoutsCompleted: 0,
    totalWorkoutMinutes: 0,
    waterGlasses: 2,
    proteinTargetGrams: 70,
    meals: [],
  };
}

export function loadSankalpState(): DailySankalpState {
  if (typeof window === "undefined") return createEmptySankalp();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptySankalp();
    const parsed = JSON.parse(raw) as DailySankalpState;
    const today = getTodayIstKey();
    if (parsed.dateKey !== today) {
      return {
        ...createEmptySankalp(),
        streakDays: parsed.workoutsCompleted > 0 || parsed.meals.length > 0 ? parsed.streakDays + 1 : 1,
        proteinTargetGrams: parsed.proteinTargetGrams || 70,
      };
    }
    return parsed;
  } catch {
    return createEmptySankalp();
  }
}

export function saveSankalpState(state: DailySankalpState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function addMealToSankalp(state: DailySankalpState, meal: MealAnalysis): DailySankalpState {
  const next: DailySankalpState = {
    ...state,
    meals: [meal, ...state.meals.filter((m) => m.id !== meal.id)].slice(0, 12),
  };
  saveSankalpState(next);
  return next;
}

export function clearAllSankalpData(): DailySankalpState {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return createEmptySankalp();
}
