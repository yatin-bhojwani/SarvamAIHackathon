# BolPost — Build Schedule, Cut List & Daily Post Drafts

> **Hackathon Window:** 25 Dec 2026 (now) → 29 Dec 2026 Evening (Hard Cutoff: 12 AM IST 30 Dec)  
> **Feature Freeze:** Morning of 29 Dec 2026

---

## Day-by-Day Task Plan

### Day 1 — 25 Dec (Today): Foundation, Smoke Test & Thin Vertical Slice
- [x] **[Agent]** Verify Sarvam docs, live models, pricing, 11-language speaker IDs, and survey rival repos across all tracks. *(Done when: `docs/PLAN.md` + `docs/ARCHITECTURE.md` committed.)*
- [x] **[Agent]** Initialize git repo, `.gitignore` (verifying `.env` ignored), `.env.example`, `AGENTS.md`, and run live 5-API smoke test (`scripts/sarvam-smoke-test.mjs`). *(Done when: all 5 APIs pass live & committed.)*
- [ ] **[Human]** Create public GitHub repo and send the SSH remote URL (e.g., `git@github.com:<user>/bolpost.git`) so agent can push today's commit. *(Done when: repo is public with commit visible.)*
- [ ] **[Agent]** Scaffold Next.js App Router + TypeScript + Tailwind CSS + shadcn/ui in repo root, install `sarvamai@latest` and `lucide-react`. *(Done when: `npm run build` succeeds cleanly.)*
- [ ] **[Agent]** Build core backend library (`src/lib/languages.ts`, `src/lib/sarvam.ts`, `src/lib/prompts.ts`, `src/lib/types.ts`) and all 7 API routes (`/api/capture`, `/api/followup`, `/api/draft`, `/api/verify`, `/api/localize`, `/api/speak`, `/api/timestamps`). *(Done when: TypeScript compiles with 0 errors and curl/node test passes against real Sarvam APIs.)*
- [ ] **[Human]** Submit first leaderboard update ("Started") and Day-1 build posts (drafts below).

### Day 2 — 26 Dec: Full UI, Audiogram Studio & Live Vercel Deploy
- [ ] **[Agent]** Build complete mobile-first editorial UI (`VoiceRecorder`, `FollowUpCard`, `DraftWorkspace` with live Prism Truth Meter + Source Proof Trace, `BroadcastStudio` with 11-language switcher + PNG Quote Card + Word-Synced Audiogram WebM exporter, `DraftHistoryDrawer` with 1-click Delete All Data). *(Done when: full end-to-end flow works locally in <45s with both mic and 1-tap sample voice notes.)*
- [ ] **[Agent]** Write & run automated verification script (`scripts/eval-languages-truth.mjs`) testing all **11 languages** (Mayura + Bulbul v4 Flash + Saaras/Dictate Odia codes) AND Prism hallucination detection (clean vs injected fake stat). *(Done when: 11/11 languages pass & hallucination trap triggers reliably.)*
- [ ] **[Human]** Connect repo to Vercel, add `SARVAM_API_KEY` env var on Vercel, and verify live URL opens on mobile + desktop. *(Done when: public live URL returns 200 and full demo works live.)*
- [ ] **[Human]** Record short 60s WIP demo clip & claim "Building" + live link on leaderboard; publish Day-2 posts.

### Day 3 — 27 Dec: Edge Cases, Audio Polish & Real-User Dogfooding
- [ ] **[Agent]** Test & harden mobile Safari/Chrome `MediaRecorder` codecs, noisy audio handling, code-mixed speech (Hinglish, Tanglish, Benglish), Indian names/numbers preservation in `Dictate` vocabulary, and clean error/empty/loading states. *(Done when: Playwright / manual test matrix passes across mobile viewport 390px and desktop 1440px.)*
- [ ] **[Agent]** Polish Audiogram Card visual typography, Indic script rendering on Canvas (Noto Sans fallback), and bilingual card option. *(Done when: exported PNG + WebM look crisp across Hindi, Tamil, Bengali, Odia, English.)*
- [ ] **[Human]** Dogfood BolPost to draft your own Day-3 build-in-public posts; log any Sarvam API rough edges for the product feedback form (`https://tally.so/r/EqK2bo`).

### Day 4 — 28 Dec: Hardening, README, Feedback & Demo Rehearsal
- [ ] **[Agent]** Write thorough `README.md` with clear setup steps, architecture diagram, exact Sarvam API file-path inventory, credit cost table, and screenshots. *(Done when: fresh clone + `npm install && npm run dev` works from README alone.)*
- [ ] **[Agent]** Run final end-to-end QA + hallucination eval + credit-cap test + build check (`npm run lint && npm run build`). *(Done when: zero console/build errors.)*
- [ ] **[Human]** Submit the Sarvam Product Feedback form (`https://tally.so/r/EqK2bo`) using real notes logged during build week; publish Day-4 posts.

### Day 5 — 29 Dec (Feature Freeze Morning → Submit Evening): Ship!
- [ ] **[Agent]** **Feature freeze at 10 AM IST.** Only bug fixes, copy polish, and verified screenshots.
- [ ] **[Human]** Record crisp **2-minute final demo video** following the Demo Script in `docs/PLAN.md`.
- [ ] **[Human]** Submit final leaderboard update ("Shipped" + live link + demo video) before **8 PM IST**, then complete official Discord final submission form.

---

## Cut List (If Running Behind Schedule)
1. **Cut first (lowest risk):** WebM video recording inside the Audiogram exporter → keep **high-res PNG Quote Card download + downloadable `.wav` voiceover + interactive live synced-word player in browser** (zero loss to core truth/multilingual story).
2. **Cut second:** Bilingual side-by-side card layout → keep single-language card in whichever of the 11 languages is selected.
3. **Never cut:** Voice Capture (`Dictate` + `Saaras v4`) + 1-Question Spoken Interview (`105B` + `Bulbul`) + Multi-platform Drafts with **Sarvam Prism Truth Audit & Proof Trace** + **11-Language Mayura Localization & Bulbul Voiceover** + Live Vercel URL.

---

## Daily Social Post Drafts (Ready for Human to Tweak & Publish)

> Every post tags `@SarvamAI` and `@SarvamForDevs` and uses `#SarvamYearEndHackathon`. Never claim unbuilt features — only post after the referenced commit/milestone is real!

### Day 1 (25 Dec) — Drafts (Use after pushing Day-1 commit)
1. **X / LinkedIn (Kickoff & Problem):**  
   "Day 1 of #SarvamYearEndHackathon! We surveyed 150+ repos and picked the Post More Online track. Our build: **BolPost** — talk for 20 seconds in any Indian language and get honest, zero-slop posts audited by Sarvam Prism so AI never invents fake numbers. First 5-API live smoke test already green! @SarvamAI @SarvamForDevs" *(Attach: terminal screenshot of `sarvam-smoke-test.mjs` passing all 5 APIs)*
2. **X (Real Technical Catch):**  
   "Cool API detail we verified on Day 1 of #SarvamYearEndHackathon: Odia is `or-IN` on Sarvam Dictate and `od-IN` on Saaras REST, Mayura, and Bulbul v4 Flash — and Bulbul v4 Flash now has native persona voices across all 11 languages including Odia (`debasish_or_narration`) and Malayalam (`anagha_ml_companion`). Wiring all 11 in from commit 1! @SarvamAI @SarvamForDevs" *(Attach: screenshot of `src/lib/languages.ts`)*

### Day 2 (26 Dec) — Drafts (Use after live deploy)
3. **X / LinkedIn (Prism Truth Gate Demo):**  
   "The worst part of AI writing tools is when they sneak in fake metrics you never said. In **BolPost**, every generated post runs through `sarvam-prism` (`/v2/systemone`) to score Groundedness, Zero-Slop, and Safety with calibrated probabilities — watch what happens when we type a fake stat and hit Re-Verify. @SarvamAI @SarvamForDevs #SarvamYearEndHackathon" *(Attach: 15s screen clip of Prism flagging an invented stat red)*
4. **X / LinkedIn (Live Link):**  
   "BolPost is live! Speak 20 seconds in Hinglish, Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, or English → answer 1 spoken follow-up → get verified X/LinkedIn/WhatsApp drafts + native voiceover & Quote Card. No login needed. Try it: <LIVE_URL> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon" *(Attach: mobile screenshot of live app)*

### Day 3–5 (27–29 Dec)
- Drafted **inside BolPost itself** from real voice updates (dogfooding proof!) showcasing: 11-language test results, a real bug fixed, and the final 2-minute demo video.
