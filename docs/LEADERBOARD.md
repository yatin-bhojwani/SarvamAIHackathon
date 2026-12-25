# Leaderboard & Proof Tracker (Updated Daily)

> User is handling social posts and leaderboard form submissions; agent keeps repo commits, API evidence, language proofs, and README up to date.

| Item | Max / Target | Claimed | Remaining | Agent Prepares | Human Action | Proof Needed |
|---|---:|---:|---:|---|---|---|
| **Progress Stage** (Started 10 / Building 30 / Shipped 50) | 50 | 0 | 50 | Working commits, live Vercel build, final README | Submit stage updates on `#update` | Public GitHub repo URL + live link + demo |
| **Sarvam Products Really Used** (10×3 + 5×3 = 45) | 45 (6 APIs) | 0 | 45 | Real server calls in `src/app/api/*` + README file-path table (`Dictate`, `Saaras v4`, `Sarvam 105B`, `Sarvam Prism`, `Mayura`, `Bulbul v4 Flash`) | Confirm product list in `#update` | Code file paths listed below |
| **Build Streak** (5/day + 15 bonus) | 40 | 0 | 40 | Real feature/test commits each day Dec 25–29 | Push / verify daily commit before 12 AM IST | Public GitHub commit history |
| **Project Score** (5 questions × 10) | 50 | 0 | 50 | Strong product, truth audit, tests, demo script | Submit final form cleanly | Working app + demo + README |
| **Indian Languages Working** (2 × 10) | 20 | 0 | 20 | End-to-end support & automated test across `hi`, `bn`, `ta`, `te`, `gu`, `kn`, `ml`, `mr`, `pa`, `od` (+ `en`) | Test & showcase in demo/posts | Passing `scripts/eval-languages-truth.mjs` output |
| **Live Link** | 10 | 0 | 10 | Vercel-ready Next.js build | Deploy to Vercel & paste URL in `#update` | Publicly accessible URL |
| **Demo Video** | 10 | 0 | 10 | 2-minute script in `docs/PLAN.md` | Record & upload video, submit link | Video URL |
| **README with Setup Steps** | 5 | 0 | 5 | Complete `README.md` with env/run steps & API map | Review | `README.md` in repo root |
| **Social Posts** (4 each, ≤5/day) | up to 100 | 0 | 100 | Daily drafts in `docs/TASKS.md` (+ BolPost dogfooding!) | Publish on X/LinkedIn w/ tags & submit links | Post URLs (`@SarvamAI @SarvamForDevs #SarvamYearEndHackathon`) |
| **Product Feedback Form** | 10 | 0 | 10 | Real Sarvam API friction log below | Submit `https://tally.so/r/EqK2bo` w/ registered email | Registered email submission |

---

## Sarvam Products Code Map (Updated as Routes Are Built)

| # | Sarvam Product | Model / Endpoint | File Path | Real Job in BolPost |
|---|---|---|---|---|
| 1 | **Sarvam Dictate** | `POST /v2/dictate` | `src/app/api/capture/route.ts` | Cleans spoken fillers/self-corrections & enforces custom brand/name vocabulary |
| 2 | **Saaras v4 (STT)** | `saaras:v4` (`POST /speech-to-text`) | `src/app/api/capture/route.ts`, `src/app/api/timestamps/route.ts` | Verbatim ASR fallback + word-level timestamps (`timestamp_granularity="word"`) for synced audiogram captions |
| 3 | **Sarvam 105B** | `sarvam-105b-conversations` (`POST /v2/chat/completions`) | `src/app/api/followup/route.ts`, `src/app/api/draft/route.ts` | 1-question voice interview + truth-grounded X/LinkedIn/WhatsApp drafting with inline source quotes |
| 4 | **Sarvam Prism** | `sarvam-prism` (`POST /v2/systemone`) | `src/app/api/verify/route.ts`, `src/app/api/draft/route.ts` | Calibrated Truth (`grounded`), Anti-Slop (`no_ai_slop`), Safety (`safety_clear`), Hook (`score`), & Platform (`choice`) verifier |
| 5 | **Mayura (Translate)** | `mayura:v1` (`POST /translate`) | `src/app/api/localize/route.ts` | Colloquial & code-mixed localization across 10 Indian languages + English |
| 6 | **Bulbul v4 Flash (TTS)** | `bulbul:v4-flash` (`POST /text-to-speech`) | `src/app/api/speak/route.ts` | Speaks follow-up prompt aloud + native voiceover across all 11 languages for Audiogram export |

---

## Sarvam API Developer Feedback Log (For `https://tally.so/r/EqK2bo`)

1. **Odia BCP-47 split (`od-IN` vs `or-IN`):** `saaras:v4` REST, `bulbul:v4-flash`, and `mayura:v1` require `od-IN`, whereas `POST /v2/dictate` and Realtime STT require `or-IN` (and Bulbul Odia speaker IDs use `_or_`). Standardizing or accepting both aliases across endpoints would prevent silent 400s.
2. **`bulbul:v4-flash` speaker discovery:** Finding the latest Dec 2026 Malayalam (`_ml_`) and Odia (`_or_`) persona IDs required triggering a 400 error on `/text-to-speech`; a dedicated `GET /v2/voices` JSON endpoint (like `GET /v2/models`) would be super helpful for builders.
3. **`sarvam-105b` `content: null` with default reasoning:** When `reasoning_effort` defaults to `low` and `max_tokens` is tight, reasoning tokens consume the output budget and return `content: null` — great that `sarvam-105b-conversations` avoids this cleanly.
4. **`saaras:v4` `timestamp_granularity="word"` response shape:** Live API returns `words: [{ text, start, end }]` at the top level rather than nested under `timestamps.words`. Worth highlighting in the REST response example so JS/TS developers parse word timings cleanly on the first try.
