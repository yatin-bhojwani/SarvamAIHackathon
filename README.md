# VyayamShala (व्यायामशाला)

**Train like a classical Indian Akhada. Eat your real Indian thali. Stay consistent in all 11 Indian languages.**

Built for the **Sarvam AI Year-End Hackathon 2026** — Track: **Resolution 02 · Hit the Gym** (*"Build a fitness or health habit app"*).

---

## Why VyayamShala

Most fitness apps in India fail in week two for two reasons:
1. **Indian food doesn't fit Western calorie trackers.** Nobody weighs 147g of boiled chicken — people eat *3 rotis, ek katori rajma, idli-sambar, poha, or hostel mess thalis*.
2. **English-only workout timers feel cold and ignore joint pain.** Generic apps tell someone with knee pain to do 40 jump squats, and don't speak the warm, grounding language of an Indian **Akhada Guru**.

**VyayamShala** brings Indian classical visual heritage (peacock-indigo jharokha arches, brass temple bells, sandalwood parchment, marigold motifs) together with **7 Sarvam AI capabilities** across **10 Indian languages + English**:

1. **Vyayam Akhada (Live Voice-Guided Workout + Prism Pain Guard):** Tell the Guru your energy, time, or any ache by voice (or pick a 1-tap session). **Sarvam Prism** detects knee/back pain in real time and **automatically strips high-impact squats & jumps**, swapping in safe low-impact mobility. An animated Indian courtyard stage guides every round with brass temple bell chimes and live **Bulbul v4 Flash** coaching cues.
2. **Aahar Thali (Indian Meal Photo & Voice Scanner):** Snap a photo of your plate (**Sarvam Token Factory Vision — Gemma 4**) or speak your meal in Hinglish/Tamil/Telugu/etc. (**Sarvam Dictate** with custom Indian dish vocabulary). Get an illustrated **Brass Thali** protein/carb breakdown, a **Sarvam Prism** safety & protein audit, and one affordable ₹15–₹40 Indian protein upgrade (*sattu, roasted chana, boiled eggs, paneer, dahi*).
3. **Sankalp Shrine & 11-Language Victory Poster:** Track your daily Vyayam, Protein, and Pani (water) locally on your device (zero accounts, 1-click delete all data) and export a vibrant **1080×1080 Rajasthani-bordered PNG Victory Poster** localized into any of **11 Indian languages** via **Mayura** + voiced by **Bulbul v4 Flash**.

---

## Sarvam AI Products Used (File-Path Map)

All Sarvam calls run strictly server-side with `SARVAM_API_KEY` read from environment variables (`src/lib/sarvam.ts`), exponential backoff on `429`/`503`, and a hard daily budget cap (`SARVAM_DAILY_BUDGET_INR`).

| # | Sarvam Product | Model / Endpoint | File Path | Role in VyayamShala |
|---|---|---|---|---|
| 1 | **Sarvam Dictate** | `POST /v2/dictate` | `src/app/api/capture/route.ts`, `src/lib/sarvam.ts` | Cleans spoken Indian meals & workout prompts with custom dish/exercise vocabulary (`or-IN` for Odia) |
| 2 | **Saaras v4 (STT)** | `saaras:v4` (`POST /speech-to-text`) | `src/app/api/capture/route.ts` | Verbatim speech fallback with keyterms for noisy gym/mess rooms (`od-IN` for Odia) |
| 3 | **Sarvam Token Factory Vision** | `gemma4` (`POST /v2/chat/completions`) | `src/app/api/meal/route.ts`, `src/lib/sarvam.ts` | Live photo scanning of Indian thalis, tiffins, and canteen plates |
| 4 | **Sarvam 105B** | `sarvam-105b-conversations` (`POST /v2/chat/completions`) | `src/app/api/workout/route.ts`, `src/app/api/meal/route.ts` | Crafts personalized classical Indian workouts (*Dand-Baithak*, *Surya Namaskar*) & affordable Indian protein upgrades |
| 5 | **Sarvam Prism** | `sarvam-prism` (`POST /v2/systemone`) | `src/app/api/workout/route.ts`, `src/app/api/meal/route.ts` | Real-time calibrated pain/injury safety gate (`noul`), workout style router (`choice`), and meal protein/safety audit (`score` + `noul`) |
| 6 | **Mayura (Translate)** | `mayura:v1` (`POST /translate`) | `src/app/api/localize/route.ts` | Colloquial translation of Guru verdicts and Victory Poster mantras across all 11 languages |
| 7 | **Bulbul v4 Flash (TTS)** | `bulbul:v4-flash` (`POST /text-to-speech`) | `src/app/api/speak/route.ts` | Live Akhada Guru coaching cues & Aahar advice across all 11 native personas |

---

## Supported Languages (10 Indian Languages + English)

Verified end-to-end in `src/lib/languages.ts` (handling Odia `or-IN` on Dictate vs `od-IN` on Saaras/Mayura/Bulbul):
- Hindi (`hi-IN`) · Bengali (`bn-IN`) · Tamil (`ta-IN`) · Telugu (`te-IN`) · Gujarati (`gu-IN`)
- Kannada (`kn-IN`) · Malayalam (`ml-IN`) · Marathi (`mr-IN`) · Punjabi (`pa-IN`) · Odia (`od-IN` / `or-IN`) · English (`en-IN`)

---

## Setup & Run Locally

```bash
git clone <your-repo-url>
cd SarvamHackathon
npm install
cp .env.example .env
# Add SARVAM_API_KEY=<your-key> to .env
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No login required — tap any workout preset (including the **Low-Impact Knee-Safe** Prism safety demo!) or any Indian Thali preset, or use your mic/camera live.

### Verification Commands

```bash
npm run typecheck && npm run build
npm run smoke
npm run eval
```

---

## Safety, Privacy & Cost Guardrails
- **Medical safety:** Nutrition numbers are clearly labeled rough estimates; whenever pain or injury is detected by Sarvam Prism, high-impact moves are automatically removed and a doctor-consultation caution is shown.
- **Privacy:** Zero server storage of user meals, photos, or workout history. All Sankalp data lives locally in your browser with 1-click **Delete all local data**.
- **Hard credit cap:** `SARVAM_DAILY_BUDGET_INR` (default ₹50/day) + per-IP rate limiting in `src/lib/sarvam.ts`.
