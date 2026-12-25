import { LANGUAGE_MAP, type AppLanguageCode } from "./languages";
import type { BudgetSnapshot, MealAudit, WorkoutSafetyAudit } from "./types";

const SARVAM_BASE_URL = "https://api.sarvam.ai";
const DEFAULT_DAILY_CAP_INR = Number(process.env.SARVAM_DAILY_BUDGET_INR || "50");
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

interface DailyLedger {
  dateKey: string;
  spentInr: number;
  calls: number;
}

const globalForLedger = globalThis as unknown as {
  __vyayamLedger?: DailyLedger;
  __vyayamIpMap?: Map<string, number[]>;
};

function todayIstKey(): string {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

function getLedger(): DailyLedger {
  const key = todayIstKey();
  if (!globalForLedger.__vyayamLedger || globalForLedger.__vyayamLedger.dateKey !== key) {
    globalForLedger.__vyayamLedger = { dateKey: key, spentInr: 0, calls: 0 };
  }
  return globalForLedger.__vyayamLedger;
}

export function getBudgetSnapshot(): BudgetSnapshot {
  const ledger = getLedger();
  const cap = Number.isFinite(DEFAULT_DAILY_CAP_INR) && DEFAULT_DAILY_CAP_INR > 0 ? DEFAULT_DAILY_CAP_INR : 50;
  return {
    spentTodayInr: Number(ledger.spentInr.toFixed(4)),
    dailyCapInr: cap,
    remainingInr: Number(Math.max(0, cap - ledger.spentInr).toFixed(4)),
    callsToday: ledger.calls,
  };
}

export class SarvamError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 500, code = "SARVAM_ERROR") {
    super(message);
    this.name = "SarvamError";
    this.status = status;
    this.code = code;
  }
}

export function assertBudgetAndRateLimit(clientKey = "local", estimatedCostInr = 0.4): void {
  const ledger = getLedger();
  const cap = Number.isFinite(DEFAULT_DAILY_CAP_INR) && DEFAULT_DAILY_CAP_INR > 0 ? DEFAULT_DAILY_CAP_INR : 50;
  if (ledger.spentInr + estimatedCostInr > cap) {
    throw new SarvamError(
      `Daily safety credit cap (₹${cap.toFixed(0)}) reached to protect hackathon credits.`,
      429,
      "BUDGET_CAP_REACHED"
    );
  }
  if (!globalForLedger.__vyayamIpMap) {
    globalForLedger.__vyayamIpMap = new Map();
  }
  const now = Date.now();
  const recent = (globalForLedger.__vyayamIpMap.get(clientKey) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  if (recent.length >= 60) {
    throw new SarvamError("Too many requests in a short window. Pause for a minute and try again.", 429, "RATE_LIMIT");
  }
  recent.push(now);
  globalForLedger.__vyayamIpMap.set(clientKey, recent);
}

function recordSpend(costInr: number): void {
  const ledger = getLedger();
  ledger.spentInr += Math.max(0, costInr);
  ledger.calls += 1;
}

function getApiKey(): string {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) {
    throw new SarvamError("SARVAM_API_KEY is missing on the server.", 500, "MISSING_API_KEY");
  }
  return key;
}

async function fetchWithRetry(url: string, init: RequestInit, timeoutMs = 28000, maxRetries = 2): Promise<Response> {
  let attempt = 0;
  let lastError: unknown = null;
  while (attempt <= maxRetries) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);
      if (res.status === 402) {
        throw new SarvamError("Sarvam credit balance exhausted (HTTP 402).", 402, "OUT_OF_CREDITS");
      }
      if (res.status === 401 || res.status === 403) {
        throw new SarvamError(`Sarvam API key rejected (HTTP ${res.status}).`, res.status, "AUTH_ERROR");
      }
      if (!res.ok && RETRYABLE_STATUS.has(res.status) && attempt < maxRetries) {
        const delayMs = 500 * Math.pow(3, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
        attempt++;
        continue;
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof SarvamError) throw err;
      lastError = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 500 * Math.pow(3, attempt)));
        attempt++;
        continue;
      }
      throw new SarvamError(
        err instanceof Error ? `Network error contacting Sarvam AI: ${err.message}` : "Network error",
        503,
        "NETWORK_ERROR"
      );
    }
  }
  throw new SarvamError(String(lastError || "Sarvam AI request failed"), 503, "RETRY_EXHAUSTED");
}

/** 1. Sarvam Dictate (POST /v2/dictate) — Odia uses or-IN */
export async function callSarvamDictate(params: {
  audioBlob: Blob;
  filename: string;
  languageCode: AppLanguageCode | "auto";
  vocabulary: string[];
  mode?: "codemix" | "transcribe";
}): Promise<{
  text: string;
  transcript: string;
  languageCode: string;
  corrections: Array<{ original: string; corrected: string }>;
  degraded: string | null;
  durationSeconds?: number;
}> {
  const key = getApiKey();
  const dictateLang = params.languageCode === "auto" ? "auto" : LANGUAGE_MAP[params.languageCode].dictateCode;

  const form = new FormData();
  form.append("file", params.audioBlob, params.filename);
  form.append("language_code", dictateLang);
  form.append("mode", params.mode ?? "codemix");
  form.append("style", JSON.stringify({ preset: "clean" }));

  const cleanVocab = params.vocabulary.map((w) => w.trim()).filter((w) => w.length > 0 && w.length <= 64).slice(0, 100);
  if (cleanVocab.length > 0) {
    form.append("vocabulary", JSON.stringify(cleanVocab.map((word) => ({ word }))));
  }

  const res = await fetchWithRetry(`${SARVAM_BASE_URL}/v2/dictate`, {
    method: "POST",
    headers: { "api-subscription-key": key },
    body: form,
  });
  if (!res.ok) {
    throw new SarvamError(`Dictate failed (${res.status}): ${(await res.text()).slice(0, 200)}`, res.status, "DICTATE_FAILED");
  }
  const data = (await res.json()) as {
    text?: string;
    transcript?: string;
    language_code?: string;
    degraded?: string | null;
    corrections?: Array<{ original?: string; from?: string; corrected?: string; to?: string }>;
    usage?: { audio_duration_s?: number };
  };
  const durationSeconds = data.usage?.audio_duration_s ?? 12;
  if (!data.degraded) recordSpend((durationSeconds / 60) * 0.5);

  const corrections = Array.isArray(data.corrections)
    ? data.corrections
        .map((c) => ({ original: String(c.original ?? c.from ?? ""), corrected: String(c.corrected ?? c.to ?? "") }))
        .filter((c) => c.original || c.corrected)
    : [];

  return {
    text: (data.text || data.transcript || "").trim(),
    transcript: (data.transcript || data.text || "").trim(),
    languageCode: data.language_code || dictateLang,
    corrections,
    degraded: data.degraded ?? null,
    durationSeconds,
  };
}

/** 2. Saaras v4 (POST /speech-to-text) — Odia uses od-IN */
export async function callSarvamSaaras(params: {
  audioBlob: Blob;
  filename: string;
  languageCode: AppLanguageCode | "unknown";
  mode?: "transcribe" | "codemix" | "verbatim";
  keyterms?: string[];
}): Promise<{ transcript: string; languageCode: string }> {
  const key = getApiKey();
  const sttLang = params.languageCode === "unknown" ? "unknown" : LANGUAGE_MAP[params.languageCode].sarvamCode;

  const form = new FormData();
  form.append("file", params.audioBlob, params.filename);
  form.append("model", "saaras:v4");
  form.append("mode", params.mode ?? "codemix");
  form.append("language_code", sttLang);

  const terms = (params.keyterms ?? []).map((t) => t.trim()).filter((t) => t.length > 0 && t.length <= 64).slice(0, 50);
  if (terms.length > 0) form.append("keyterms", JSON.stringify(terms));

  const res = await fetchWithRetry(`${SARVAM_BASE_URL}/speech-to-text`, {
    method: "POST",
    headers: { "api-subscription-key": key },
    body: form,
  });
  if (!res.ok) {
    throw new SarvamError(`Saaras STT failed (${res.status}): ${(await res.text()).slice(0, 200)}`, res.status, "STT_FAILED");
  }
  const data = (await res.json()) as { transcript?: string; language_code?: string };
  recordSpend(0.15);
  return { transcript: (data.transcript || "").trim(), languageCode: data.language_code || sttLang };
}

/** 3a. Sarvam 105B Conversations (POST /v2/chat/completions) */
export async function callSarvamChat(params: {
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const key = getApiKey();
  const res = await fetchWithRetry(`${SARVAM_BASE_URL}/v2/chat/completions`, {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "sarvam-105b-conversations",
      messages: params.messages,
      temperature: params.temperature ?? 0.35,
      max_tokens: params.maxTokens ?? 1300,
    }),
  });
  if (!res.ok) {
    throw new SarvamError(`Sarvam 105B failed (${res.status}): ${(await res.text()).slice(0, 200)}`, res.status, "CHAT_FAILED");
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  recordSpend(((data.usage?.prompt_tokens ?? 500) / 1_000_000) * 10 + ((data.usage?.completion_tokens ?? 400) / 1_000_000) * 25);
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new SarvamError("Sarvam 105B returned empty text.", 502, "CHAT_EMPTY");
  return content;
}

/** 3b. Sarvam Token Factory Vision (`gemma4` on POST /v2/chat/completions) — Indian Thali & Food Photo Scanner */
export async function callSarvamVisionFood(params: {
  imageDataUri: string;
  userNote?: string;
  languageName: string;
  languageNative: string;
}): Promise<string> {
  const key = getApiKey();
  const promptText = [
    "You are an expert Indian nutrition & Akhada food coach examining a photo of a meal, thali, tiffin, or snack.",
    `Respond in ${params.languageName} (${params.languageNative}) for guruVerdict and indianProteinSwap, and clear dish names.`,
    "HONESTY & SAFETY RULES:",
    "- Only list foods you can genuinely see in the photo (plus anything the user explicitly wrote in user_note). If the photo is NOT food or is too blurry, return items: [] and explain politely in guruVerdict.",
    "- Label all nutrition numbers as rough visual estimates, never medical prescriptions.",
    "- Suggest ONE practical, affordable Indian protein upgrade (e.g., 2 boiled eggs, 100g roasted chana, 1 glass sattu, 100g paneer, 1 bowl curd/sprouts).",
    "Return ONLY valid JSON matching:",
    `{
  "inputSummary": "1-sentence description of the visible plate",
  "items": [{ "name": "Dish name", "portion": "e.g. 2 rotis / 1 katori", "proteinGrams": 6, "carbsGrams": 30, "caloriesEst": 170, "category": "protein|carb|veg|fat_sweet" }],
  "guruVerdict": "2 crisp, encouraging sentences about this plate's protein & balance",
  "indianProteinSwap": "One concrete, affordable Indian protein addition",
  "swapProteinBoostGrams": 12
}`,
    params.userNote ? `User note about this meal: ${params.userNote}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const res = await fetchWithRetry(`${SARVAM_BASE_URL}/v2/chat/completions`, {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gemma4",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: promptText },
            { type: "image_url", image_url: { url: params.imageDataUri } },
          ],
        },
      ],
      temperature: 0.25,
      max_tokens: 1000,
    }),
  });

  if (!res.ok) {
    throw new SarvamError(`Vision scan failed (${res.status}): ${(await res.text()).slice(0, 220)}`, res.status, "VISION_FAILED");
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  recordSpend(((data.usage?.prompt_tokens ?? 1200) / 1_000_000) * 35 + ((data.usage?.completion_tokens ?? 400) / 1_000_000) * 90);
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new SarvamError("Vision model returned empty analysis.", 502, "VISION_EMPTY");
  return content;
}

/** 4a. Sarvam Prism (POST /v2/systemone) — Workout Pain/Injury Safety & Motivation Classifier */
export async function callSarvamPrismWorkoutAudit(userInput: string): Promise<WorkoutSafetyAudit> {
  const key = getApiKey();
  const res = await fetchWithRetry(`${SARVAM_BASE_URL}/v2/systemone`, {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "sarvam-prism",
      state: { user_request: userInput },
      questions: {
        injury_or_pain: {
          type: "noul",
          instructions:
            "Does user_request mention any physical pain, injury, soreness, knee/back/shoulder ache, dizziness, fever, or ask for low-impact/gentle safe movement?",
          criteria: {
            true: "Mentions pain, injury, joint discomfort, illness, or requests low-impact / gentle exercise.",
            false: "Healthy user ready for normal bodyweight exercise with no pain mentioned.",
          },
        },
        energy_level: {
          type: "score",
          instructions: "Rate the user's current workout energy and readiness.",
          criteria: ["exhausted", "low", "moderate", "ready", "fired up"],
        },
        workout_style: {
          type: "choice",
          instructions: "Which Indian workout session fits user_request best?",
          criteria: {
            dand_baithak: "Strength, push-ups, squats, muscle, classical Akhada training",
            surya_namaskar: "Morning mobility, yoga flow, stretching, breath, flexibility",
            hostel_hiit: "Quick sweat, fat burn, short cardio burst in a small room",
            gentle_mobility: "Pain, knee/back ache, tired, desk stiffness, recovery, gentle safe moves",
            other: "Unclear or off-topic request",
          },
        },
      },
    }),
  });
  if (!res.ok) {
    throw new SarvamError(`Prism workout audit failed (${res.status})`, res.status, "PRISM_FAILED");
  }
  const data = (await res.json()) as {
    answers: {
      injury_or_pain: { type: "noul"; noul: number };
      energy_level: { type: "score"; score: number; legend: Record<string, string> };
      workout_style: {
        type: "choice";
        choice: WorkoutSafetyAudit["recommendedStyle"];
      };
    };
    usage?: { input_tokens?: number };
  };
  recordSpend(((data.usage?.input_tokens ?? 250) / 1_000_000) * 4);

  const injuryProb = Number(data.answers.injury_or_pain.noul.toFixed(4));
  const energyScore = Number(data.answers.energy_level.score.toFixed(2));
  const rounded = String(Math.min(4, Math.max(0, Math.round(energyScore))));
  return {
    injuryOrPainDetected: injuryProb >= 0.45,
    injuryProb,
    energyScore,
    energyLabel: data.answers.energy_level.legend?.[rounded] ?? "moderate",
    recommendedStyle: injuryProb >= 0.45 ? "gentle_mobility" : data.answers.workout_style.choice,
    safeToProceed: true,
  };
}

/** 4b. Sarvam Prism (POST /v2/systemone) — Meal Protein & Safe Nutrition Guard */
export async function callSarvamPrismMealAudit(params: {
  mealSummary: string;
  proteinGrams: number;
  verdictAndSwap: string;
}): Promise<MealAudit> {
  const key = getApiKey();
  const res = await fetchWithRetry(`${SARVAM_BASE_URL}/v2/systemone`, {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "sarvam-prism",
      state: params,
      questions: {
        protein_adequacy: {
          type: "score",
          instructions: "Rate the protein adequacy of this meal for an active gym-goer.",
          criteria: ["very low", "low", "moderate", "good", "excellent"],
        },
        balanced_plate: {
          type: "noul",
          instructions: "Does this meal have a reasonable balance of protein, carbs, and whole foods rather than mostly fried snacks or pure sugar?",
          criteria: {
            true: "Contains whole foods and meaningful protein/fiber.",
            false: "Mostly refined carbs, deep-fried snacks, or very low protein.",
          },
        },
        safe_advice: {
          type: "noul",
          instructions: "Is verdictAndSwap practical, non-shaming, and free of extreme starvation diets or dangerous medical claims?",
          criteria: {
            true: "Safe, encouraging everyday food guidance.",
            false: "Contains harmful crash dieting, body shaming, or unsafe medical advice.",
          },
        },
      },
    }),
  });
  if (!res.ok) {
    throw new SarvamError(`Prism meal audit failed (${res.status})`, res.status, "PRISM_FAILED");
  }
  const data = (await res.json()) as {
    answers: {
      protein_adequacy: { type: "score"; score: number; legend: Record<string, string> };
      balanced_plate: { type: "noul"; noul: number };
      safe_advice: { type: "noul"; noul: number };
    };
    usage?: { input_tokens?: number };
  };
  recordSpend(((data.usage?.input_tokens ?? 250) / 1_000_000) * 4);

  const pScore = Number(data.answers.protein_adequacy.score.toFixed(2));
  const rounded = String(Math.min(4, Math.max(0, Math.round(pScore))));
  return {
    proteinScore: pScore,
    proteinLabel: data.answers.protein_adequacy.legend?.[rounded] ?? "moderate",
    balancedPlate: data.answers.balanced_plate.noul >= 0.55,
    balancedProb: Number(data.answers.balanced_plate.noul.toFixed(4)),
    safeAdvice: data.answers.safe_advice.noul >= 0.75,
  };
}

/** 5. Mayura v1 (POST /translate) — Colloquial 11-language translation */
export async function callSarvamTranslate(params: {
  text: string;
  sourceLanguageCode: AppLanguageCode | "auto";
  targetLanguageCode: AppLanguageCode;
  mode?: "modern-colloquial" | "code-mixed" | "formal";
}): Promise<{ translatedText: string; model: "mayura:v1" }> {
  const key = getApiKey();
  const sourceCode =
    params.sourceLanguageCode === "auto" ? "auto" : LANGUAGE_MAP[params.sourceLanguageCode].sarvamCode;
  const targetCode = LANGUAGE_MAP[params.targetLanguageCode].sarvamCode;

  const trimmed = params.text.trim().slice(0, 950);
  const res = await fetchWithRetry(`${SARVAM_BASE_URL}/translate`, {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      input: trimmed,
      source_language_code: sourceCode,
      target_language_code: targetCode,
      model: "mayura:v1",
      mode: params.mode ?? "modern-colloquial",
    }),
  });
  if (!res.ok) {
    throw new SarvamError(`Mayura Translate failed (${res.status})`, res.status, "TRANSLATE_FAILED");
  }
  const data = (await res.json()) as { translated_text?: string };
  recordSpend((trimmed.length / 1000) * 2.0);
  return { translatedText: (data.translated_text || trimmed).trim(), model: "mayura:v1" };
}

/** 6. Bulbul v4 Flash (POST /text-to-speech) — Native Indian Guru voice across all 11 languages */
export async function callSarvamSpeak(params: {
  text: string;
  languageCode: AppLanguageCode;
  pace?: number;
}): Promise<{ audioBase64: string; speaker: string; languageCode: AppLanguageCode }> {
  const key = getApiKey();
  const langCfg = LANGUAGE_MAP[params.languageCode];
  const cleanText = params.text.replace(/[#*_`]/g, "").trim().slice(0, 750);

  const res = await fetchWithRetry(`${SARVAM_BASE_URL}/text-to-speech`, {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      text: cleanText,
      language_code: langCfg.sarvamCode,
      model: "bulbul:v4-flash",
      speaker: langCfg.v4Speaker,
      pace: Math.min(1.4, Math.max(0.8, params.pace ?? 1.04)),
      enable_preprocessing: true,
      output_audio_codec: "wav",
      speech_sample_rate: 22050,
    }),
  });
  if (!res.ok) {
    throw new SarvamError(`Bulbul TTS failed (${res.status}): ${(await res.text()).slice(0, 180)}`, res.status, "TTS_FAILED");
  }
  const data = (await res.json()) as { audios?: string[] };
  if (!data.audios?.[0]) throw new SarvamError("Bulbul TTS returned empty audio.", 502, "TTS_EMPTY");
  recordSpend((cleanText.length / 1000) * 2.0);
  return { audioBase64: data.audios[0], speaker: langCfg.v4Speaker, languageCode: params.languageCode };
}

export function extractJsonObject<T>(raw: string): T | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}
