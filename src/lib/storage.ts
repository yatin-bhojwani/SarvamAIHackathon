import type { SavedSession } from "./types";

const STORAGE_KEY = "bolpost_sessions_v1";

export function loadSavedSessions(): SavedSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedSession[]) : [];
  } catch {
    return [];
  }
}

export function saveSessionLocally(session: SavedSession): SavedSession[] {
  if (typeof window === "undefined") return [];
  const existing = loadSavedSessions().filter((s) => s.id !== session.id);
  const next = [session, ...existing].slice(0, 25);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors gracefully
  }
  return next;
}

export function deleteSessionLocally(id: string): SavedSession[] {
  if (typeof window === "undefined") return [];
  const next = loadSavedSessions().filter((s) => s.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function clearAllLocalSessions(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
