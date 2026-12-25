import type { AppLanguageCode } from "./languages";

export type PlatformId = "x_post" | "linkedin" | "whatsapp_status";

export type TonePreset = "builder" | "candid" | "storyteller";

export interface VocabularyCorrection {
  original: string;
  corrected: string;
}

export interface SourceSegment {
  id: string;
  role: "initial" | "followup_answer";
  languageCode: AppLanguageCode;
  rawTranscript: string;
  cleanedText: string;
  corrections: VocabularyCorrection[];
  provider: "dictate" | "saaras" | "typed" | "sample";
  durationSeconds?: number;
}

export interface ClaimCitation {
  claim: string;
  sourceQuote: string;
}

export interface PrismAudit {
  grounded: number;
  noAiSlop: number;
  safetyClear: number;
  hookScore: number; // 0..4 expected index from Prism (UI renders 1..5)
  hookLabel: string;
  bestPlatform: PlatformId | "other";
  bestPlatformProb: number;
  passedTruthGate: boolean;
  unavailable?: boolean;
  auditedAt: string;
}

export interface PlatformDraft {
  platform: PlatformId;
  label: string;
  text: string;
  claims: ClaimCitation[];
  audit: PrismAudit;
  wasAutoRepaired: boolean;
}

export interface WordTimestamp {
  word: string;
  start: number;
  end: number;
}

export interface SavedSession {
  id: string;
  createdAt: string;
  primaryLanguage: AppLanguageCode;
  vocabulary: string[];
  segments: SourceSegment[];
  followUpQuestion?: string;
  drafts: PlatformDraft[];
  localizations: Partial<Record<AppLanguageCode, string>>;
}

export interface BudgetSnapshot {
  spentTodayInr: number;
  dailyCapInr: number;
  remainingInr: number;
  callsToday: number;
}
