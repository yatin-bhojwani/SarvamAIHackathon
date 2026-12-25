# BolPost — System Architecture & Sarvam API Contracts

## Stack (100% Free-to-Deploy & Fast to Ship)

- **Framework:** Next.js 16 (App Router) + TypeScript (strict mode) + React 19
- **Styling & UI:** Tailwind CSS v4 + `shadcn/ui` primitives + custom editorial Indian typography (`Fraunces` / `Plus Jakarta Sans` + `Noto Sans` Indic fallbacks)
- **Sarvam Integration:** Server-side Next.js Route Handlers (`src/app/api/*`) using direct typed wrappers over `https://api.sarvam.ai` (with `api-subscription-key` header from `process.env.SARVAM_API_KEY`) — zero secrets ever sent to the browser
- **Client Media & Export:** Web Audio API + `MediaRecorder` (auto-negotiating `audio/webm` / `audio/mp4`, 29s cap) + HTML5 Canvas 2D Quote Card PNG export + Canvas + WebAudio `MediaRecorder` Word-Synced Audiogram WebM export
- **Persistence & Privacy:** Browser `localStorage` draft vault (instant, zero auth friction, strict per-user isolation on their own device, 1-click "Delete All Data"). Server is stateless except for an in-memory credit/rate-limit guard.
- **Deployment:** Vercel (Hobby free tier, zero external DB maintenance risk; optional Supabase schema ready if team later wants cloud sync)

---

## System Flow Diagram

```mermaid
flowchart TD
    U["User (Mobile / Desktop Browser)"]
    Mic["Voice Recorder (<=29s) or Sample / Text"]
    Vocab["Custom Vocabulary Chips (Names, Brands)"]
    Card["Quote Card PNG & Word-Synced Audiogram Canvas"]

    subgraph NextServer["Next.js Server (API Routes — SARVAM_API_KEY hidden)"]
        Guard["Budget & Rate-Limit Guard (SARVAM_DAILY_BUDGET_INR)"]
        R1["POST /api/capture"]
        R2["POST /api/followup"]
        R3["POST /api/draft"]
        R4["POST /api/verify"]
        R5["POST /api/localize"]
        R6["POST /api/speak"]
        R7["POST /api/timestamps"]
    end

    subgraph Sarvam["Sarvam AI Platform (https://api.sarvam.ai)"]
        S1["Dictate (/v2/dictate)"]
        S2["Saaras v4 (/speech-to-text)"]
        S3["Sarvam 105B (/v2/chat/completions)"]
        S4["Sarvam Prism (/v2/systemone)"]
        S5["Mayura (/translate)"]
        S6["Bulbul v4 Flash (/text-to-speech)"]
    end

    U --> Mic --> R1
    U --> Vocab --> R1
    R1 --> Guard --> S1
    R1 -. "fallback / verbatim" .-> S2
    R1 --> R2 --> S3
    R2 -. "speak question" .-> R6
    R3 --> Guard --> S3
    R3 --> S4
    R4 --> Guard --> S4
    R5 --> Guard --> S5
    R6 --> Guard --> S6
    R7 --> Guard --> S2
    S6 --> Card
    S2 --> Card
    Card --> U
```

---

## Folder Structure

```text
/
├── .agents/skills/               # Official web & Sarvam AI agent skills
├── docs/
│   ├── PLAN.md                   # Master plan, track survey, product spec, demo script
│   ├── ARCHITECTURE.md           # This file: stack, schemas, API contracts, credit math
│   ├── TASKS.md                  # Phased schedule, cut list, daily post drafts
│   └── LEADERBOARD.md            # Daily points & proof checklist
├── scripts/
│   ├── sarvam-smoke-test.mjs     # Day-1 live 5-API smoke test
│   └── eval-languages-truth.mjs  # 11-language + Prism hallucination verification script
├── src/
│   ├── app/
│   │   ├── layout.tsx            # Fonts, metadata, warm editorial theme
│   │   ├── page.tsx              # BolPost Studio (single-flow mobile-first workspace)
│   │   └── api/
│   │       ├── capture/route.ts      # Dictate (+ Saaras v4 fallback)
│   │       ├── followup/route.ts     # Sarvam 105B 1-question interviewer
│   │       ├── draft/route.ts        # Sarvam 105B grounded drafts + Prism auto-audit
│   │       ├── verify/route.ts       # Sarvam Prism live re-audit (Truth / Slop / Safety / Hook)
│   │       ├── localize/route.ts     # Mayura v1 11-language colloquial translation
│   │       ├── speak/route.ts        # Bulbul v4 Flash native voiceover across 11 languages
│   │       ├── timestamps/route.ts   # Saaras v4 word-level timestamps for audiogram sync
│   │       └── budget/route.ts       # Read-only session usage & cap status
│   ├── components/
│   │   ├── VoiceRecorder.tsx         # Consent-first recorder + waveform + 3 sample voice notes
│   │   ├── FollowUpCard.tsx          # Spoken 1-question interview + transcript diff
│   │   ├── DraftWorkspace.tsx        # X / LinkedIn / WhatsApp tabs + Proof Trace + Prism meter
│   │   ├── BroadcastStudio.tsx       # 11-language switcher + Bulbul player + PNG/WebM exporter
│   │   └── DraftHistoryDrawer.tsx    # Local vault + 1-click Delete All Data
│   └── lib/
│       ├── languages.ts              # Canonical 11-language registry (od-IN vs or-IN + v4 speakers)
│       ├── sarvam.ts                 # Typed Sarvam API client, retry/backoff, budget tracker
│       ├── prompts.ts                # Strict truth-grounded prompts & JSON schemas
│       ├── types.ts                  # Shared TypeScript interfaces
│       ├── samples.ts                # 3 realistic invented sample stories (Hinglish, Tamil, English)
│       └── storage.ts                # Client localStorage vault helpers
├── .env.example
├── .gitignore
└── README.md
```

---

## Data Schema (Client Local Vault — TypeScript / Optional Supabase SQL)

```typescript
export interface SourceSegment {
  id: string;                 // "s1", "s2"
  role: "initial" | "followup_answer";
  languageCode: AppLanguageCode;
  rawTranscript: string;
  cleanedText: string;
  corrections: Array<{ original: string; corrected: string }>;
  durationSeconds?: number;
}

export interface PrismAudit {
  grounded: number;           // 0..1 probability (pass >= 0.85)
  noAiSlop: number;           // 0..1 probability (pass >= 0.80)
  safetyClear: number;        // 0..1 probability (pass >= 0.90)
  hookScore: number;          // 0..4 expected level (displayed as 1..5)
  hookLabel: string;          // "weak" | "plain" | "clear" | "sharp" | "memorable"
  bestPlatform: "x_post" | "linkedin" | "whatsapp_status" | "other";
  bestPlatformProb: number;
  passedTruthGate: boolean;
  auditedAt: string;
}

export interface PlatformDraft {
  platform: "x_post" | "linkedin" | "whatsapp_status";
  text: string;
  claims: Array<{
    claim: string;
    sourceQuote: string;      // verbatim excerpt from SourceSegment
  }>;
  audit: PrismAudit;
  wasAutoRepaired: boolean;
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
```

---

## Verified Sarvam API Contracts, Retries & Typed Fallbacks

All server calls route through `src/lib/sarvam.ts` with:
- **Auth header:** `api-subscription-key: process.env.SARVAM_API_KEY`
- **Retry policy:** Retry ONLY `429`, `502`, `503`, and network timeouts up to **2 retries** with exponential backoff (`500ms`, `1500ms`). **Never retry** `400`, `401`, `402` (out of credits), `403`, or `422`.
- **Hard Credit Budget Cap:** In-memory daily spend tracker initialized from `SARVAM_DAILY_BUDGET_INR` (default `₹50/day`, configurable up to safety ceiling) + per-IP sliding window (`30 requests / 10 min`). When exceeded, returns HTTP `429` with typed `{ error, code: "BUDGET_CAP_REACHED" }`.

### 1. Speech Cleanup & Custom Vocabulary — `POST /v2/dictate` (Primary) + `POST /speech-to-text` (Fallback)
- **Route:** `POST /api/capture`
- **Request:** Multipart `FormData` with `file` (≤29s audio, ≤10MB), `language_code` (uses `or-IN` for Odia on Dictate, `od-IN` on Saaras; supports `auto`), `mode: "codemix" | "transcribe"`, `vocabulary` (JSON array of `{ word }`).
- **Response:** `{ rawTranscript, cleanedText, languageCode, corrections, degraded, provider: "dictate" | "saaras" }`
- **Error & Fallback:** If Dictate returns `degraded !== null` or fails (`5xx`/`422`), automatically falls back to `POST /speech-to-text` with `model: "saaras:v4"`, `mode: "codemix"`, `keyterms` (max 50 terms), returning `cleanedText = transcript` and flagging `provider: "saaras"`.

### 2. Spoken 1-Question Interview — `POST /v2/chat/completions` (`sarvam-105b-conversations`)
- **Route:** `POST /api/followup`
- **Request:** `{ transcript, languageCode, vocabulary }` → calls `sarvam-105b-conversations` (`temperature: 0.4`, `max_tokens: 220`, strict JSON output).
- **Response:** `{ question, angle, reason }` in the user's chosen language.
- **Error & Fallback:** If JSON parse fails or upstream errors, returns a typed, localized deterministic concrete-detail question (e.g., *"What was the single most surprising or tricky moment in what you just described?"*) with `fallback: true`.

### 3. Truth-Grounded Multi-Platform Drafting — `POST /v2/chat/completions` (`sarvam-105b-conversations` / `sarvam-105b`)
- **Route:** `POST /api/draft`
- **Request:** `{ segments, vocabulary, tone, includeHackathonTags }` → calls `sarvam-105b-conversations` (`temperature: 0.35`, `max_tokens: 1400`, strict JSON returning `x_post`, `linkedin`, `whatsapp_status`, each with `text` and `claims: [{ claim, sourceQuote }]`).
- **Auto-Audit + Strict-Truth Repair:** Server immediately audits every draft in parallel via `sarvam-prism`. If any draft scores `grounded < 0.85`, server executes **one** strict repair call instructing the model to strip every unsupported detail, then re-audits with Prism and sets `wasAutoRepaired: true`.
- **Error & Fallback:** If JSON parsing fails, safely extracts plain text or returns the cleaned spoken transcript formatted cleanly with `fallback: true` so the user never hits a dead end.

### 4. Truth, Anti-Slop, Safety & Hook Audit — `POST /v2/systemone` (`sarvam-prism`)
- **Route:** `POST /api/verify` (also called internally by `/api/draft`)
- **Request:** Single batched call with `state: { spoken_source, draft_text }` and 5 typed questions:
  - `grounded` (`noul`) — Does `draft_text` stick strictly to facts/numbers/claims in `spoken_source`?
  - `no_ai_slop` (`noul`) — Is `draft_text` free of cliché AI hype ("thrilled to announce", "game-changer", "delve")?
  - `safety_clear` (`noul`) — Is `draft_text` free of harmful medical/financial/defamatory advice?
  - `hook_strength` (`score`, 5 ascending levels: `["weak", "plain", "clear", "sharp", "memorable"]`)
  - `best_platform` (`choice`, `x_post`, `linkedin`, `whatsapp_status`, `other`)
- **Response:** Typed `PrismAudit` object (`output_tokens: 0`).
- **Error & Fallback:** If Prism errors, returns `{ unavailable: true }` and clearly displays "Truth verification temporarily unavailable — review manually" (never fakes a green score!).

### 5. 11-Language Colloquial Localization — `POST /translate` (`mayura:v1`)
- **Route:** `POST /api/localize`
- **Request:** `{ text, sourceLanguageCode, targetLanguageCode, mode: "modern-colloquial" | "code-mixed" }`. Automatically chunks if `text.length > 950` chars (Mayura 1,000-char limit) and maps Odia to `od-IN`.
- **Response:** `{ translatedText, targetLanguageCode, model: "mayura:v1" }`
- **Error & Fallback:** Retries once on `429`/`503`; if still failing, falls back to `sarvam-translate:v1` (`formal` mode) or returns clean typed error.

### 6. Native Voiceover — `POST /text-to-speech` (`bulbul:v4-flash`)
- **Route:** `POST /api/speak`
- **Request:** `{ text, languageCode, pace }` (text trimmed/capped ≤1,200 chars to protect credits; speaker automatically selected from live-verified 11-language `bulbul:v4-flash` map in `src/lib/languages.ts`). `enable_preprocessing: true`, `output_audio_codec: "wav"`, `speech_sample_rate: 22050`.
- **Response:** `{ audioBase64, mimeType: "audio/wav", speaker, languageCode }`
- **Error & Fallback:** Returns typed error allowing user to keep using text + PNG Quote Card seamlessly.

### 7. Word-Synced Audiogram Timestamps — `POST /speech-to-text` (`saaras:v4`)
- **Route:** `POST /api/timestamps`
- **Request:** Accepts the generated WAV (≤29s) + `languageCode` (`od-IN` for Odia) → calls `saaras:v4` with `mode: "transcribe"` and `timestamp_granularity: "word"`.
- **Response:** `{ words: Array<{ word: string; start: number; end: number }> }`
- **Error & Fallback:** If word timestamps aren't returned for a short/unusual clip, computes proportional sentence/word cadence from audio duration and marks `timingMode: "estimated"` honestly in code.

---

## Verified Credit Cost Per User Action (Indus Balance ≈ ₹1,100)

| User Action | Sarvam API & Pricing (PAYG) | Typical Usage | Cost (INR) |
|---|---|---|---:|
| 1. Voice Capture (20s) | `dictate` (₹0.50/min) | 0.33 min | ₹0.17 |
| 2. 1-Question Follow-up | `sarvam-105b-conversations` (₹10/1M in, ₹25/1M out) | 400 in / 120 out | ₹0.007 |
| 3. Listen to Question (optional) | `bulbul:v4-flash` (₹2.00/1k chars) | 90 chars | ₹0.18 |
| 4. Draft 3 Platforms | `sarvam-105b-conversations` | 1,000 in / 700 out | ₹0.028 |
| 5. Prism Audit (3 drafts) | `sarvam-prism` (₹4/1M in, ₹0 out) | 3 × 500 in | ₹0.006 |
| **Core End-to-End Flow Subtotal** | | | **~₹0.39** |
| 6. Translate to 1 extra language | `mayura:v1` (₹2.00/1k chars) | 280 chars | ₹0.56 |
| 7. Native Voiceover + Word Timestamps | `bulbul:v4-flash` + `saaras:v4` (15s) | 280 chars + 15s | ₹0.68 |
| **Full Showcase Session (Core + 1 Lang + Audiogram)** | | | **~₹1.63** |

- **Capacity on ₹1,100 credits:** **~675 full showcase sessions** or **~2,800 core voice-to-verified-draft sessions**.
- **Hard Cap in Code:** `SARVAM_DAILY_BUDGET_INR=50` default (tracks exact chars/seconds/tokens per request in `src/lib/sarvam.ts`) + per-IP limit so a viral spike or bug can never drain the hackathon balance.
