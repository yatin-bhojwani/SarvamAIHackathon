# BolPost (बोलपोस्ट)

**Talk for 20 seconds in any Indian language. Leave with honest, Prism-verified posts, 11-language localizations, and word-synced audiogram cards.**

Built for the **Sarvam AI Year-End Hackathon 2026** — Track: **Resolution 07 · Post More Online**.

---

## Why BolPost

Most builders, students, and creators across India have real stories to share every day — what broke, what worked, what they learned — yet freeze at the blank text box. Generic AI writers make it worse: they mangle Indian code-mixed speech, misspell local names, and inject cringey corporate hype or invented metrics.

**BolPost** turns a 20-second voice note into ready-to-publish posts you can genuinely stand behind:

1. **Speak naturally (any of 11 languages or code-mix):** Sarvam **Dictate** strips fillers and self-corrections while protecting your custom brand/product names (`vocabulary`).
2. **Answer one sharp spoken follow-up:** **Sarvam 105B** asks a single concrete question (spoken aloud via **Bulbul v4 Flash**) to pull out one real detail instead of letting AI invent fluff.
3. **Audit every draft with Sarvam Prism:** Before you copy anything, **Sarvam Prism** (`POST /v2/systemone`) grades every draft with calibrated probabilities for **Grounded Truth**, **Zero AI Slop**, **Safety Clear**, and **Hook Clarity** — auto-tightening any draft that drops below `85%` grounded, plus a live **"Test Truth Guard"** button so anyone can watch Prism catch an invented stat in real time.
4. **Broadcast across 11 Indian languages + Export Share Cards:** One tap translates colloquially via **Mayura**, narrates via **Bulbul v4 Flash** native personas (including Malayalam and Odia), syncs word captions via **Saaras v4**, and exports a **1080×1080 PNG Quote Card**, **WAV audio**, or **WebM Audiogram**.

---

## Sarvam AI Products Used (6 APIs — File-Path Map)

Every Sarvam API runs server-side behind Next.js Route Handlers with `SARVAM_API_KEY` read strictly from server environment variables (`src/lib/sarvam.ts`), retry/backoff on `429`/`503`, and a hard daily credit safety cap (`SARVAM_DAILY_BUDGET_INR`).

| # | Sarvam Product | Model / Endpoint | Code Location | Role in BolPost |
|---|---|---|---|---|
| 1 | **Sarvam Dictate** | `POST /v2/dictate` | `src/app/api/capture/route.ts`, `src/lib/sarvam.ts` | Cleans spoken fillers/self-corrections & enforces custom name/brand vocabulary (`or-IN` for Odia) |
| 2 | **Saaras v4 (STT)** | `saaras:v4` (`POST /speech-to-text`) | `src/app/api/capture/route.ts`, `src/app/api/timestamps/route.ts` | Verbatim ASR fallback + word-level timestamps (`timestamp_granularity="word"`) for synced audiogram captions |
| 3 | **Sarvam 105B** | `sarvam-105b-conversations` (`POST /v2/chat/completions`) | `src/app/api/followup/route.ts`, `src/app/api/draft/route.ts` | 1-question voice interviewer + multi-platform grounded drafting with inline source-quote citations |
| 4 | **Sarvam Prism** | `sarvam-prism` (`POST /v2/systemone`) | `src/app/api/verify/route.ts`, `src/app/api/draft/route.ts` | Calibrated Truth (`grounded`), Anti-Slop (`no_ai_slop`), Safety (`safety_clear`), Hook (`score`), and Platform (`choice`) verifier |
| 5 | **Mayura (Translate)** | `mayura:v1` (`POST /translate`) | `src/app/api/localize/route.ts` | Modern-colloquial and code-mixed translation across all 10 Indian languages + English |
| 6 | **Bulbul v4 Flash (TTS)** | `bulbul:v4-flash` (`POST /text-to-speech`) | `src/app/api/speak/route.ts` | Speaks follow-up prompt aloud + native voiceovers across all 11 languages using verified v4 personas |

---

## Supported Languages (10 Indian Languages + English)

All 11 languages are wired end-to-end in `src/lib/languages.ts` (including Odia's `or-IN` on Dictate vs `od-IN` on Saaras/Mayura/Bulbul) and verified by `npm run eval`:

- **Hindi** (`hi-IN`) · **Bengali** (`bn-IN`) · **Tamil** (`ta-IN`) · **Telugu** (`te-IN`) · **Gujarati** (`gu-IN`)
- **Kannada** (`kn-IN`) · **Malayalam** (`ml-IN`) · **Marathi** (`mr-IN`) · **Punjabi** (`pa-IN`) · **Odia** (`od-IN` / `or-IN`) · **English** (`en-IN`)

---

## Setup & Run Locally

### Prerequisites
- Node.js 20+ and npm
- A Sarvam AI API key from [indus.sarvam.ai/key-management](https://indus.sarvam.ai/key-management)

### Quick Start

```bash
git clone <your-repo-url>
cd SarvamHackathon
npm install
cp .env.example .env
# Edit .env and set SARVAM_API_KEY=<your-key>
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No login required — record your voice, type a note, or click one of the 3 sample stories (Hinglish, Tamil, English) to test the full live pipeline in under 45 seconds.

### Verification Scripts

```bash
# 5-API live smoke test (Bulbul -> Saaras round-trip -> Mayura -> Sarvam 105B -> Prism)
npm run smoke

# Full 11-language pipeline + Sarvam Prism hallucination-guard evaluation
npm run eval

# Type-check & production build
npm run typecheck && npm run build
```

---

## Privacy, Consent & Cost Guardrails

- **No silent publishing:** Nothing is ever posted automatically. You always edit and click Copy or Download yourself.
- **No server-side user data storage:** Saved drafts stay strictly in your browser (`localStorage`), with a 1-click **Delete all local data** option inside the Saved dialog.
- **Honest labeling:** AI narration is labeled clearly on exported cards, and demo stories are marked as samples.
- **Hard credit cap:** `SARVAM_DAILY_BUDGET_INR` (default ₹50/day) and per-IP rate limiting protect the hackathon balance (~₹0.39 per core voice-to-verified-draft session).

---

## Planning & Hackathon Docs

- [Master Plan, Track Survey & Demo Script](docs/PLAN.md)
- [Architecture, API Contracts & Credit Math](docs/ARCHITECTURE.md)
- [Build Schedule, Cut List & Post Drafts](docs/TASKS.md)
- [Leaderboard & Proof Tracker](docs/LEADERBOARD.md)
