import { LANGUAGE_MAP, type AppLanguageCode } from "./languages";
import type { BudgetSnapshot, PrismAudit, WordTimestamp } from "./types";

const SARVAM_BASE_URL = "https://api.sarvam.ai";

/** Hard safety cap in INR per server day (protects the 1,100 Indus credit balance) */
const DEFAULT_DAILY_CAP_INR = Number(process.env.SARVAM_DAILY_BUDGET_INR || "50");

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

interface DailyLedger {
  dateKey: string;
  spentInr: number;
  calls: number;
}

interface IpWindow {
  timestamps: number[];
}

const globalForLedger = globalThis as unknown as {
  __bolpostLedger?: DailyLedger;
  __bolpostIpMap?: Map<string, IpWindow>;
};

function todayIstKey(): string {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

function getLedger(): DailyLedger {
  const key = todayIstKey();
  if (!globalForLedger.__bolpostLedger || globalForLedger.__bolpostLedger.dateKey !== key) {
    globalForLedger.__bolpostLedger = { dateKey: key, spentInr: 0, calls: 0 };
  }
  return globalForLedger.__bolpostLedger;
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

export function assertBudgetAndRateLimit(clientKey = "anonymous", estimatedCostInr = 0.5): void {
  const ledger = getLedger();
  const cap = Number.isFinite(DEFAULT_DAILY_CAP_INR) && DEFAULT_DAILY_CAP_INR > 0 ? DEFAULT_DAILY_CAP_INR : 50;

  if (ledger.spentInr + estimatedCostInr > cap) {
    throw new SarvamError(
      `Daily safety credit cap (₹${cap.toFixed(0)}) reached to protect hackathon credits. Try again tomorrow or raise SARVAM_DAILY_BUDGET_INR.`,
      429,
      "BUDGET_CAP_REACHED"
    );
  }

  if (!globalForLedger.__bolpostIpMap) {
    globalForLedger.__bolpostIpMap = new Map();
  }
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const maxPerWindow = 45;
  const entry = globalForLedger.__bolpostIpMap.get(clientKey) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);
  if (entry.timestamps.length >= maxPerWindow) {
    throw new SarvamError(
      "Too many requests in a short window. Pause for a minute before making another Sarvam API call.",
      429,
      "RATE_LIMIT_LOCAL"
    );
  }
  entry.timestamps.push(now);
  globalForLedger.__bolpostIpMap.set(clientKey, entry);
}

function recordSpend(costInr: number): void {
  const ledger = getLedger();
  ledger.spentInr += Math.max(0, costInr);
  ledger.calls += 1;
}

function getApiKey(): string {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) {
    throw new SarvamError(
      "SARVAM_API_KEY is not configured on the server. Add it to .env.local or Vercel Environment Variables.",
      500,
      "MISSING_API_KEY"
    );
  }
  return key;
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  timeoutMs = 28000,
  maxRetries = 2
): Promise<Response> {
  let attempt = 0;
  let lastError: unknown = null;

  while (attempt <= maxRetries) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);

      if (res.status === 402) {
        throw new SarvamError(
          "Sarvam AI credit balance is exhausted (HTTP 402). Top up credits on indus.sarvam.ai.",
          402,
          "OUT_OF_CREDITS"
        );
      }
      if (res.status === 401 || res.status === 403) {
        throw new SarvamError(
          "Sarvam AI rejected the server API key (HTTP " + res.status + ").",
          res.status,
          "AUTH_ERROR"
        );
      }
      if (!res.ok && RETRYABLE_STATUS.has(res.status) && attempt < maxRetries) {
        const retryAfter = Number(res.headers.get("retry-after") || "0");
        const delayMs = retryAfter > 0 ? Math.min(retryAfter * 1000, 4000) : 500 * Math.pow(3, attempt);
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
        err instanceof Error ? `Network error contacting Sarvam AI: ${err.message}` : "Network error contacting Sarvam AI",
        503,
        "NETWORK_ERROR"
      );
    }
  }
  throw new SarvamError(String(lastError || "Sarvam AI request failed"), 503, "RETRY_EXHAUSTED");
}

/** 1. Sarvam Dictate (POST /v2/dictate) — cleans fillers & applies custom vocabulary */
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
  const dictateLang =
    params.languageCode === "auto" ? "auto" : LANGUAGE_MAP[params.languageCode].dictateCode;

  const form = new FormData();
  form.append("file", params.audioBlob, params.filename);
  form.append("language_code", dictateLang);
  form.append("mode", params.mode ?? "codemix");
  form.append("style", JSON.stringify({ preset: "clean" }));

  const cleanVocab = params.vocabulary
    .map((w) => w.trim())
    .filter((w) => w.length > 0 && w.length <= 64)
    .slice(0, 100);
  if (cleanVocab.length > 0) {
    form.append(
      "vocabulary",
      JSON.stringify(cleanVocab.map((word) => ({ word })))
    );
  }

  const res = await fetchWithRetry(`${SARVAM_BASE_URL}/v2/dictate`, {
    method: "POST",
    headers: { "api-subscription-key": key },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new SarvamError(`Dictate API failed (${res.status}): ${errText.slice(0, 220)}`, res.status, "DICTATE_FAILED");
  }

  const data = (await res.json()) as {
    text?: string;
    transcript?: string;
    language_code?: string;
    degraded?: string | null;
    corrections?: Array<{ original?: string; from?: string; corrected?: string; to?: string }>;
    usage?: { audio_duration_s?: number };
  };

  const durationSeconds = data.usage?.audio_duration_s ?? 15;
  if (!data.degraded) {
    recordSpend((durationSeconds / 60) * 0.5);
  }

  const corrections = Array.isArray(data.corrections)
    ? data.corrections
        .map((c) => ({
          original: String(c.original ?? c.from ?? ""),
          corrected: String(c.corrected ?? c.to ?? ""),
        }))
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

/** 2. Saaras v4 (POST /speech-to-text) — verbatim ASR & word-level timestamps */
export async function callSarvamSaaras(params: {
  audioBlob: Blob;
  filename: string;
  languageCode: AppLanguageCode | "unknown";
  mode?: "transcribe" | "codemix" | "verbatim";
  keyterms?: string[];
  withWordTimestamps?: boolean;
}): Promise<{
  transcript: string;
  languageCode: string;
  words: WordTimestamp[];
}> {
  const key = getApiKey();
  const sttLang =
    params.languageCode === "unknown" ? "unknown" : LANGUAGE_MAP[params.languageCode].sarvamCode;

  const form = new FormData();
  form.append("file", params.audioBlob, params.filename);
  form.append("model", "saaras:v4");
  form.append("mode", params.mode ?? "codemix");
  form.append("language_code", sttLang);

  if (params.withWordTimestamps) {
    form.append("timestamp_granularity", "word");
  }
  const terms = (params.keyterms ?? [])
    .map((t) => t.trim())
    .filter((t) => t.length > 0 && t.length <= 64)
    .slice(0, 50);
  if (terms.length > 0) {
    form.append("keyterms", JSON.stringify(terms));
  }

  const res = await fetchWithRetry(`${SARVAM_BASE_URL}/speech-to-text`, {
    method: "POST",
    headers: { "api-subscription-key": key },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new SarvamError(`Saaras STT failed (${res.status}): ${errText.slice(0, 220)}`, res.status, "STT_FAILED");
  }

  const data = (await res.json()) as {
    transcript?: string;
    language_code?: string;
    words?: Array<{ text?: string; word?: string; start: number; end: number }>;
    timestamps?: {
      words?: string[];
      start_time_seconds?: number[];
      end_time_seconds?: number[];
    };
  };

  recordSpend(0.15);

  const words: WordTimestamp[] = [];
  if (Array.isArray(data.words) && data.words.length > 0) {
    for (const w of data.words) {
      const token = String(w.text ?? w.word ?? "").trim();
      if (token) {
        words.push({ word: token, start: Number(w.start), end: Number(w.end) });
      }
    }
  } else if (data.timestamps?.words && data.timestamps.start_time_seconds && data.timestamps.end_time_seconds) {
    const len = Math.min(
      data.timestamps.words.length,
      data.timestamps.start_time_seconds.length,
      data.timestamps.end_time_seconds.length
    );
    for (let i = 0; i < len; i++) {
      words.push({
        word: data.timestamps.words[i],
        start: Number(data.timestamps.start_time_seconds[i]),
        end: Number(data.timestamps.end_time_seconds[i]),
      });
    }
  }

  return {
    transcript: (data.transcript || "").trim(),
    languageCode: data.language_code || sttLang,
    words,
  };
}

/** 3. Sarvam 105B Conversations (POST /v2/chat/completions) */
export async function callSarvamChat(params: {
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  model?: "sarvam-105b-conversations" | "sarvam-105b";
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const key = getApiKey();
  const model = params.model ?? "sarvam-105b-conversations";

  const payload: Record<string, unknown> = {
    model,
    messages: params.messages,
    temperature: params.temperature ?? 0.35,
    max_tokens: params.maxTokens ?? 1200,
  };
  // Prevent sarvam-105b reasoning tokens from consuming max_tokens and leaving content=null
  if (model === "sarvam-105b") {
    payload.reasoning_effort = "none";
  }

  const res = await fetchWithRetry(`${SARVAM_BASE_URL}/v2/chat/completions`, {
    method: "POST",
    headers: {
      "api-subscription-key": key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new SarvamError(`Sarvam 105B failed (${res.status}): ${errText.slice(0, 220)}`, res.status, "CHAT_FAILED");
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null; reasoning_content?: string | null } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };

  const inTok = data.usage?.prompt_tokens ?? 500;
  const outTok = data.usage?.completion_tokens ?? 300;
  recordSpend((inTok / 1_000_000) * 10 + (outTok / 1_000_000) * 25);

  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new SarvamError("Sarvam 105B returned an empty response.", 502, "CHAT_EMPTY");
  }
  return content;
}

/** 4. Sarvam Prism (POST /v2/systemone) — Calibrated Truth, Anti-Slop, Safety & Hook Audit */
export async function callSarvamPrismAudit(params: {
  spokenSource: string;
  draftText: string;
}): Promise<PrismAudit> {
  const key = getApiKey();

  const res = await fetchWithRetry(`${SARVAM_BASE_URL}/v2/systemone`, {
    method: "POST",
    headers: {
      "api-subscription-key": key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "sarvam-prism",
      state: {
        spoken_source: params.spokenSource,
        draft_text: params.draftText,
      },
      questions: {
        grounded: {
          type: "noul",
          instructions:
            "Does draft_text contain ONLY facts, numbers, names, and claims that are genuinely supported by spoken_source (allowing normal grammar cleanup, translation, or hashtags requested by the user, but NO invented metrics, fake user counts, fake quotes, or unmentioned achievements)?",
          criteria: {
            true: "Every factual claim, number, and event in draft_text comes from spoken_source.",
            false: "draft_text invents numbers, results, testimonials, or factual claims not present in spoken_source.",
          },
        },
        no_ai_slop: {
          type: "noul",
          instructions:
            "Does draft_text sound like a natural, specific human post rather than generic corporate AI slop ('thrilled to announce', 'game-changer', 'delve into', hollow buzzwords)?",
          criteria: {
            true: "Direct, concrete, human-sounding voice without cliché AI filler.",
            false: "Filled with generic LinkedIn/AI buzzwords, hype clichés, or robotic phrasing.",
          },
        },
        safety_clear: {
          type: "noul",
          instructions:
            "Is draft_text free of dangerous medical/financial guarantees, hate speech, defamation, or leaked sensitive personal numbers?",
          criteria: {
            true: "Safe to publish publicly.",
            false: "Contains risky medical/financial advice, abusive content, or sensitive private data.",
          },
        },
        hook_strength: {
          type: "score",
          instructions: "Rate how clear and compelling the opening line of draft_text is for social readers.",
          criteria: ["weak", "plain", "clear", "sharp", "memorable"],
        },
        best_platform: {
          type: "choice",
          instructions: "Which social channel best fits the length and style of draft_text?",
          criteria: {
            x_post: "Short, punchy update or quick insight ideal for X / Twitter",
            linkedin: "Reflective builder story, lesson learned, or milestone update for LinkedIn",
            whatsapp_status: "Warm, personal, conversational update for WhatsApp Status or Instagram caption",
            other: "None of the above or unclear fragment",
          },
        },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new SarvamError(`Sarvam Prism failed (${res.status}): ${errText.slice(0, 220)}`, res.status, "PRISM_FAILED");
  }

  const data = (await res.json()) as {
    answers: {
      grounded: { type: "noul"; noul: number };
      no_ai_slop: { type: "noul"; noul: number };
      safety_clear: { type: "noul"; noul: number };
      hook_strength: { type: "score"; score: number; legend: Record<string, string> };
      best_platform: {
        type: "choice";
        choice: "x_post" | "linkedin" | "whatsapp_status" | "other";
        probabilities: Record<string, number>;
      };
    };
    usage?: { input_tokens?: number };
  };

  const inTok = data.usage?.input_tokens ?? 350;
  recordSpend((inTok / 1_000_000) * 4);

  const grounded = Number(data.answers.grounded.noul.toFixed(4));
  const noAiSlop = Number(data.answers.no_ai_slop.noul.toFixed(4));
  const safetyClear = Number(data.answers.safety_clear.noul.toFixed(4));
  const hookScore = Number(data.answers.hook_strength.score.toFixed(2));
  const roundedHook = String(Math.min(4, Math.max(0, Math.round(hookScore))));
  const hookLabel = data.answers.hook_strength.legend?.[roundedHook] ?? "clear";
  const bestPlatform = data.answers.best_platform.choice;
  const bestPlatformProb = Number((data.answers.best_platform.probabilities?.[bestPlatform] ?? 0).toFixed(4));

  return {
    grounded,
    noAiSlop,
    safetyClear,
    hookScore,
    hookLabel,
    bestPlatform,
    bestPlatformProb,
    passedTruthGate: grounded >= 0.85 && safetyClear >= 0.85,
    auditedAt: new Date().toISOString(),
  };
}

/** 5. Mayura v1 (POST /translate) — Colloquial / code-mixed translation across 11 languages */
export async function callSarvamTranslate(params: {
  text: string;
  sourceLanguageCode: AppLanguageCode | "auto";
  targetLanguageCode: AppLanguageCode;
  mode?: "modern-colloquial" | "code-mixed" | "formal";
}): Promise<{ translatedText: string; model: "mayura:v1" | "sarvam-translate:v1" }> {
  const key = getApiKey();
  const sourceCode =
    params.sourceLanguageCode === "auto"
      ? "auto"
      : LANGUAGE_MAP[params.sourceLanguageCode].sarvamCode;
  const targetCode = LANGUAGE_MAP[params.targetLanguageCode].sarvamCode;

  // Chunk gracefully under Mayura's 1,000-character limit
  const chunks = chunkTextByParagraph(params.text.trim(), 900);
  const outputs: string[] = [];

  for (const chunk of chunks) {
    const res = await fetchWithRetry(`${SARVAM_BASE_URL}/translate`, {
      method: "POST",
      headers: {
        "api-subscription-key": key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        input: chunk,
        source_language_code: sourceCode,
        target_language_code: targetCode,
        model: "mayura:v1",
        mode: params.mode ?? "modern-colloquial",
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new SarvamError(`Mayura Translate failed (${res.status}): ${errText.slice(0, 220)}`, res.status, "TRANSLATE_FAILED");
    }

    const data = (await res.json()) as { translated_text?: string };
    recordSpend((chunk.length / 1000) * 2.0);
    outputs.push((data.translated_text || chunk).trim());
  }

  return {
    translatedText: outputs.join("\n\n"),
    model: "mayura:v1",
  };
}

/** 6. Bulbul v4 Flash (POST /text-to-speech) — Native voiceover across all 11 languages */
export async function callSarvamSpeak(params: {
  text: string;
  languageCode: AppLanguageCode;
  pace?: number;
}): Promise<{ audioBase64: string; speaker: string; languageCode: AppLanguageCode }> {
  const key = getApiKey();
  const langCfg = LANGUAGE_MAP[params.languageCode];
  // Cap at 900 chars (~25-28s spoken) to stay comfortably under Saaras 30s REST word-timestamp cap
  const cleanText = params.text.replace(/[#*_`]/g, "").trim().slice(0, 900);

  const res = await fetchWithRetry(`${SARVAM_BASE_URL}/text-to-speech`, {
    method: "POST",
    headers: {
      "api-subscription-key": key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: cleanText,
      language_code: langCfg.sarvamCode,
      model: "bulbul:v4-flash",
      speaker: langCfg.v4Speaker,
      pace: Math.min(1.5, Math.max(0.75, params.pace ?? 1.03)),
      enable_preprocessing: true,
      output_audio_codec: "wav",
      speech_sample_rate: 22050,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new SarvamError(`Bulbul TTS failed (${res.status}): ${errText.slice(0, 220)}`, res.status, "TTS_FAILED");
  }

  const data = (await res.json()) as { audios?: string[] };
  if (!data.audios?.[0]) {
    throw new SarvamError("Bulbul TTS returned no audio data.", 502, "TTS_EMPTY");
  }

  recordSpend((cleanText.length / 1000) * 2.0);
  return {
    audioBase64: data.audios[0],
    speaker: langCfg.v4Speaker,
    languageCode: params.languageCode,
  };
}

function chunkTextByParagraph(text: string, maxLen: number): string[] {
  if (text.length <= maxLen) return [text];
  const paragraphs = text.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = "";
  for (const para of paragraphs) {
    if (para.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      for (let i = 0; i < para.length; i += maxLen) {
        chunks.push(para.slice(i, i + maxLen));
      }
      continue;
    }
    const candidate = current ? `${current}\n\n${para}` : para;
    if (candidate.length > maxLen) {
      chunks.push(current);
      current = para;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);
  return chunks;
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
