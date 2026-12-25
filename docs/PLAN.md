# BolPost (बोलपोस्ट) — Hackathon Master Plan

> **Track:** Resolution 07 — **Post More Online** (Backup: Resolution 02 — Hit the Gym)  
> **One-liner:** Talk for 20 seconds in any Indian language. Get honest, zero-slop posts, 11-language localizations, and word-synced audiogram cards — every single claim audited by Sarvam Prism against your own words.

---

## Phase 0: Verified Facts & Sources

### What Was Verified Directly
1. **Hackathon Structure & Judging** (`https://www.sarvam.ai/year-end-hackathon`, `/faq`, `/wall`, verified via web index + prompt):
   - Dates: **12 AM IST 25 Dec 2026 → 12 AM IST 30 Dec 2026** (target submission: evening of 29 Dec).
   - Final score split: **90% Judges' Review**, **10% Live Leaderboard**. One winner per track.
   - Requirement: At least 1 Sarvam AI product genuinely used in code.
   - **Five Core Project Score Dimensions (0–10 each, up to 50):**
     1. Problem statement / context addressed
     2. Solution built
     3. Implementation and meaningful use of Sarvam AI products
     4. Evidence of functionality / working execution
     5. Overall impact / real-world utility
   - **Tracks Verified:**
     - **Resolution 01 — Read More Books:** Build something that helps people read more and remember it.
     - **Resolution 02 — Hit the Gym:** Build a fitness or health habit app.
     - **Resolution 03 — Save More Money:** Build a tool that helps people spend smarter and save more.
     - **Resolution 04 — Learn a New Skill:** Build a tutor or practice application designed for learning something new.
     - **Resolution 05 — Stop Procrastinating:** Build an agent that gets everyday tasks done for you.
     - **Resolution 06 — Call Family More:** Build something that keeps people close to family and friends.
     - **Resolution 07 — Post More Online:** Share your journey / help people post more online consistently (confirmed full web apps compete here, e.g., `webneco/shutter`).
     - **Open Initiative:** Open-ended track for any project using Sarvam AI products.
     - **Beta Testers:** Invite-only early access track (*explicitly skipped*).
2. **Sarvam AI Docs, Models, Pricing, Languages & Live Key** (verified directly from `https://docs.sarvam.ai/llms.txt`, `https://api.sarvam.ai/v2/models`, `models.md`, `pricing.md`, `supported-languages.md`, `rate-limits.md`, `voices.md`, `sarvamai@1.1.25`, and live smoke test `scripts/sarvam-smoke-test.mjs`):
   - **Auth:** `api-subscription-key` header (server-side only via `SARVAM_API_KEY`). Bad key = `403` (or `401` on Doc AI/Dubbing); exhausted credits = `402` (do not retry); rate limit = `429`.
   - **Live-verified working APIs on our key (25 Dec 2026):**
     - `POST /v2/dictate` (`dictate-v1-2026-11-11`): cleans fillers/self-corrections, supports custom `vocabulary` (up to 1,000 terms), returns `text`, raw `transcript`, `corrections`, `degraded`. **Odia code is `or-IN`.** Price: ₹0.50/min.
     - `POST /speech-to-text` (`saaras:v4`): 23 languages, supports `mode` (`transcribe`, `codemix`, `translate`, `verbatim`, `translit`), `keyterms` (up to 50), and `timestamp_granularity="word"` (REST limit: ≤30 s). **Odia code is `od-IN`.** Price: ₹0.49/min.
     - `POST /v2/chat/completions` (`sarvam-105b` and `sarvam-105b-conversations`): 10 Indian languages + English. `sarvam-105b` has `reasoning_effort` (`low` by default; reasoning tokens bill as output and can eat `max_tokens` leaving `content=null`!). `sarvam-105b-conversations` has reasoning off (fast, ideal for real-time follow-ups/drafts). Price: ₹10/1M in, ₹25/1M out.
     - `POST /v2/systemone` (`sarvam-prism`): System-1 calibrated probability decisions (`noul`, `choice`, `score`). Output tokens = `0` (₹4/1M input only!). Live verified: `grounded_prob=0.968` on 77 tokens.
     - `POST /translate` (`mayura:v1`): 10 Indian languages + English (`od-IN` for Odia), supports `mode="modern-colloquial"` and `code-mixed`, `source_language_code="auto"`. Max 1,000 chars/req. Price: ₹2.00/1k chars.
     - `POST /text-to-speech` (`bulbul:v4-flash`): 10 Indian languages + English (`od-IN` for Odia). Live-verified native v4 persona speaker IDs exist for **all 11 languages** (including `anagha_ml_companion` for Malayalam and `debasish_or_narration` for Odia!). Max 2,500 chars/req. Price: ₹2.00/1k chars.

### What Could Not Be Verified Directly
- Live JS-rendered `#leaderboard` rankings, `#update` exact form HTML, `/wall` live feed, and `https://tally.so/r/EqK2bo` form fields could not be read via Chrome DevTools MCP because `/home/unsaid/.config/google-chrome/DevToolsActivePort` was not present on the host. Core rules, track prompts, and judging weights were verified via indexed pages and user brief; the user is handling leaderboard updates/posts directly.

---

## Phase 1: Track Survey & Concept Selection

### Competitive Survey Across Tracks (GitHub Audit, 25 Dec 2026)

*Surveyed ~150+ public GitHub repos created Dec 18–25 mentioning Sarvam Year-End Hackathon, plus direct README and commit inspection of top rivals.*

| Track | Repos Found | Best Rival(s) & Real Quality | Obvious Ideas Taken | Gap | Our Best Idea | Fit on 5 Questions + 10 Langs | Shippable by 29 Dec? |
|---|---|---|---|---|---|---|---|
| **Read More Books** | 11+ | [SMRITI](https://github.com/whyparamvir/SMRITI) (55MB, live animated painting book that fades when forgotten), [Debate the Author](https://github.com/Abhisheknik/debate-the-author) (live), [Limn](https://github.com/kadoo69/limn), [Jirah](https://github.com/mohitgaurRGNUL/jirah-sarvam) | Snap page → debate/quiz, interactive narrated books, memory recall | Deep visual book engines already exist; hard to top SMRITI's craft | Voice reading club / quote vault | High, but dwarfed visually by SMRITI | Medium |
| **Hit the Gym** | 8+ | [Ustad](https://github.com/datasciritwik/ustad) (live MediaPipe squat counter shouting in 10 langs), [OneMoreSet](https://github.com/vigsdev/onemoreset) (5 Sarvam APIs + MediaPipe), [Haal](https://github.com/debojyoti10CC/aankhon-dekha-haal-site) (live pushup commentary) | Camera rep counting + funny Indian trainer shouting + voice meal log | Non-camera eyes-free walk/stretch/gym audio buddy & recovery check-in | **Walk & Lift Audio Coach** (backup) | Strong 10-lang voice, lower demo wow than camera reps | High |
| **Save More Money** | 11+ | [Red Pen](https://github.com/ShambhaviCode/red-pen) (live + YouTube demo, tears avoidable fees off bills + writes dispute voice notes), [BachatSetu](https://github.com/samyama-ai/bachatsetu), [PaisaPilot](https://github.com/Priyanshu-Iron/paisapilot), [Molbhav](https://github.com/Mokshitsharma/molbhav) (live) | Receipt/bill auditing, UPI ledger, Jan Aushadhi generics, bargaining | Very crowded; Red Pen already nailed visual delight + practical savings | Subscription/EMI trap voice explainer | Good, but safety/financial disclaimer limits impact | High |
| **Learn a New Skill** | 14+ | [SlateLab](https://github.com/MohammedSafwan10/slatelab) (live, 6 3Blue1Brown visual engines in 11 langs), [BlindSpot](https://github.com/bhanusreeekar7/blindspot) (6 Sarvam APIs Feynman board), [PanelCoach](https://github.com/venkatesh2615/panelcoach-skills-sarvam) | AI visual tutors, interview coaches, Feynman recall, English speaking games | Saturated with heavyweight edtech entries | Micro-practice drill tutor | High, but SlateLab & BlindSpot are brutal rivals | Medium |
| **Stop Procrastinating** | 10+ | [Bahana Court](https://github.com/Aakif9866/bahana-court) (live! Talking court puts excuses on trial w/ Prism + drafts 1st step), [Niptara](https://github.com/Ashutos1997/Sarvam-Hackathon) (live notice settler), [LOCK IN](https://github.com/zain22972/lockin) | Excuse roasting, auto-drafting scary emails/calls, task extraction | Bahana Court already nails humor + Prism + first-step execution | Voice micro-sprint starter | High, but Bahana Court owns the exact comedic/Prism hook | High |
| **Call Family More** | 14+ | [Maa Calling](https://github.com/ChaitanyaT0109/maa-calling) (live 10-lang trunk-call operator), [EchoRoots](https://github.com/barathviswamvm/EchoRoots) (live), [Khaana Khaya](https://github.com/rajayadavikrahi/khaana-khaya) (live cloned mom voice), [YaadSe](https://github.com/anujsuteri/YaadSe) (live) | Elder voice notes, cloned mom reminders, intergenerational stories, auto-calls | Most crowded track; almost every family-voice angle is already live | "Ask once, family answers" need tracker | Strong, but crowded + overlaps heavily with Maa Calling | High |
| **Post More Online** | **1** | [Shutter](https://github.com/webneco/shutter) (live, strong! Kirana shopkeeper answers doubtful AI customer → vertical shop video, 11 langs, 6 Sarvam APIs) | Shopkeeper objection-handling promo video (`Shutter`) | **HUGE GAP:** Zero truth-verified personal voice-to-post studios for builders, students, indie makers & Bharat creators who freeze at blank composers & hate AI slop | **BolPost** — Truth-verified voice-to-post + 11-language studio + word-synced audiogram cards | **10/10** — natural fit for all 11 languages & 6 Sarvam APIs; dogfoodable daily | **Very High** |
| **Open Initiative** | 30+ | [Sanjeevani](https://github.com/demisenode/sanjeevani), [Code2Video](https://github.com/saivenkat280506/code2video), [KavachCall](https://github.com/pintu544/kavachcall), [Sutradhar](https://github.com/Venkata-Manoj/Sutradhar), [Prabhav](https://github.com/LuckysHorizon/prabhav) | Video editors, hospital wards, 3D maps, scam call shields | Highest competition & widest judge variance | N/A — avoid | Variable | Low |

### Track Recommendation
- **Primary Track:** **Post More Online (Resolution 07)** — **Confidence: High (85%)**.
  - *Why:* Only **1** strong app rival (`webneco/shutter`), compared to 4–30+ strong live rivals in every other track. Better yet, `Shutter` is narrowly scoped to shopkeeper customer-objection video ads, leaving the entire **personal creator / builder / student / bilingual founder publishing workflow** wide open. Our app also natively showcases **6 Sarvam products** doing genuinely necessary jobs, works across **all 11 languages** on day one, runs reliably in any mobile/desktop browser (no fragile webcam pose-tracking or paid telephony needed), and lets us dogfood it for our own `#SarvamYearEndHackathon` posts!
- **Backup Track:** **Hit the Gym (Resolution 02)** — eyes-free voice-only walking & consistency audio buddy (non-camera niche).

---

### Three Distinct Concepts for "Post More Online"

#### Concept A: **BolPost (बोलपोस्ट)** — Truth-Verified Voice-to-Post & 11-Language Audiogram Studio *(RECOMMENDED)*
- **One-line pitch:** Talk for 20 seconds in any Indian language, answer one sharp follow-up question, and get ready-to-publish X/LinkedIn/WhatsApp posts + 11-language localizations + shareable visual audiogram cards — with every claim verified by Sarvam Prism so zero facts are ever invented.
- **Target user:** Students, hackathon builders, indie founders, regional creators, and freelancers across India who have real work/stories to share but freeze at blank text boxes and hate fake-sounding AI slop.
- **2-minute demo "wow" moment:**
  1. Speak 15 seconds of messy Hinglish/Tanglish with filler words & a brand name (*"Um, aaj maine..."*).
  2. **Dictate** strips fillers and fixes the exact custom brand name (`corrections` badge shown).
  3. **Sarvam 105B + Bulbul v4 Flash** asks 1 razor-sharp spoken follow-up question in the user's language to pull out one concrete detail.
  4. Generate 3 tailored drafts (X, LinkedIn, WhatsApp/Insta) — **Sarvam Prism** immediately audits every draft with live calibrated scores (`Grounded 96%`, `Zero-Slop 94%`, `Safety 99%`, `Hook 4.4/5`). Clicking any sentence highlights the exact spoken source quote that proves it! (Plus a live **"Hallucination Trap" demo toggle / edit** showing Prism instantly catching an unstated metric if someone tries to sneak one in!)
  5. Tap any of **10 Indian languages + English** → **Mayura** localizes colloquially → **Bulbul v4 Flash** narrates it → **Saaras v4 word timestamps** power a downloadable **Visual Quote Card (PNG) & Word-Synced Audiogram Clip** ready to attach to X/LinkedIn/WhatsApp!
- **Difference from `webneco/shutter`:** Shutter creates shop promo videos from simulated customer complaints; BolPost is an everyday personal publishing studio for *any* builder/creator/student, anchored by a verifiable **Prism Truth Receipt** + multi-platform text + 11-language visual audiogram export.
- **Sarvam products (6, every one necessary):**
  1. **Dictate (`POST /v2/dictate`)** — cleans messy speech & enforces custom project/brand vocabulary (names & numbers preserved).
  2. **Sarvam 105B (`sarvam-105b-conversations` / `sarvam-105b`)** — 1-question contextual interviewer + multi-platform grounded drafting with inline source quotes.
  3. **Sarvam Prism (`sarvam-prism`)** — calibrated probability verifier (`grounded`, `no_ai_slop`, `safety_clear`, `hook_strength`, `best_platform`) that blocks/flags hallucinations.
  4. **Mayura (`mayura:v1`)** — colloquial & code-mixed translation across all 10 Indian languages + English.
  5. **Bulbul v4 Flash (`bulbul:v4-flash`)** — speaks the interviewer's follow-up aloud + generates natural native voiceovers across all 11 languages.
  6. **Saaras v4 (`saaras:v4`, `timestamp_granularity="word"`)** — fallback verbatim ASR + exact word-level timestamps on generated/spoken audio to drive karaoke-style synced captions on the shareable Audiogram Card.
- **Biggest risk:** Could feel like a "text generator" if the UI looks like a generic chatbot. *Mitigation:* Make it feel like a tactile **Indian Editorial Broadcaster / Pocket Press Studio** — bold warm cream + vermilion ink + deep indigo palette, visible Source-to-Draft truth highlights, live Prism probability meters, and instant exportable PNG Quote Cards / Audiograms.

#### Concept B: **ThreadSutra** — Document/Screenshot-to-Story Thread Builder
- **One-line pitch:** Drop a photo of your notebook sketch, event poster, or code screenshot and speak 10 seconds about it to auto-build a numbered carousel/thread in Indian languages.
- **User:** Visual learners, designers, event organizers, students sharing notes.
- **Wow moment:** Upload a handwritten notebook page → Document AI extracts it → voice commentary weaves a 5-slide carousel.
- **Difference from Shutter:** Focuses on visual slides/carousels from documents rather than customer objection videos.
- **Sarvam products:** Document AI (`sarvam-vision-v1`), Saaras v4, Sarvam 105B, Mayura, Bulbul v4 Flash.
- **Biggest risk:** Document AI is async (job upload → poll every 5s → download), adding 15–30s latency to the first-minute demo and failing if users don't have a crisp document handy on mobile.

#### Concept C: **GupshupReel** — Two-Friend Podcast Snippet Maker
- **One-line pitch:** Talk for 20 seconds and pick a co-host persona to turn your thought into a lively 30-second bilingual banter clip with captions for Instagram/X.
- **User:** Solo creators uncomfortable talking alone on camera.
- **Wow moment:** Your real voice alternates with an AI co-host reacting in Hinglish/Tamil, exported as a video clip.
- **Difference from Shutter:** Casual creator podcast banter instead of shopkeeper haggling — **too close in format to Shutter!**
- **Sarvam products:** Saaras v4, Sarvam 105B, Bulbul v4 Flash, Mayura.
- **Biggest risk:** Overlaps too closely with `webneco/shutter`'s two-voice dialogue-to-video mechanic, making judges compare them head-to-head.

### Concept Scoring Matrix (1–10)

| Criterion | Concept A: **BolPost** | Concept B: ThreadSutra | Concept C: GupshupReel |
|---|---:|---:|---:|
| Track Fit (Post More Online) | **10** | 8 | 8 |
| Originality vs Rivals (`Shutter`) | **9** | 8 | 5 |
| 2-Min Demo Impact | **9** | 7 | 8 |
| Real Everyday Usefulness | **10** | 7 | 6 |
| Buildability by Dec 29 | **9** | 7 | 7 |
| Leaderboard / 6 Products + 11 Langs | **10** | 8 | 8 |
| **Total (out of 60)** | **57** | **45** | **42** |

### Harsh Judge Attack Against Our Winner (BolPost)
> *"Why wouldn't I just record a voice note into ChatGPT and say 'write a LinkedIn post'? Prove this isn't a wrapper!"*

**How BolPost defeats that criticism decisively in the product itself:**
1. **ChatGPT invents facts and writes cringe slop.** BolPost shows **Sarvam Prism's live calibrated truth audit** (`Grounded %`, `Zero-Slop %`, `Safety %`, `Hook /5`) AND highlights the **exact spoken words** supporting every claim. When a draft fails `grounded >= 0.85`, BolPost refuses to green-stamp it and runs a strict-grounding repair automatically.
2. **ChatGPT mangles Indian code-mix and custom names.** BolPost uses **Sarvam Dictate** with user-editable **Custom Vocabulary** (names, products, handles) and displays the exact `corrections` applied.
3. **ChatGPT only gives you text.** BolPost conducts a **1-question spoken voice interview** (in your language via Bulbul v4 Flash), localizes colloquially across **all 10 Indian languages + English** (Mayura), and exports a **ready-to-post PNG Quote Card + Word-Synced Audiogram Clip** (powered by Bulbul v4 Flash + Saaras v4 word timestamps) with **zero login and zero watermarks**!

---

## Phase 2: Product Specification (BolPost)

### Scope Discipline
- **Core Features (P0 — Must Ship & Shine):**
  1. **Voice Studio + 1-Question Spoken Interview (`Dictate` + `Saaras v4` + `Sarvam 105B` + `Bulbul v4 Flash`):**
     - Record 5–30s voice notes in any of **11 languages** (10 Indian + English, plus code-mixed Hinglish/Tanglish/etc.) with explicit mic consent, live waveform, custom brand/name vocabulary chips, and **3 instant one-tap sample voice stories** (Hindi/Hinglish, Tamil, English) + text fallback so any judge gets a real result in <45 seconds even without a mic.
     - App cleans speech (showing raw vs cleaned diff + corrections), then asks **1 crisp, relevant follow-up question** (readable + spoken aloud in the user's language) to draw out a real detail before drafting (skippable with 1 tap).
  2. **Truth-Verified Multi-Platform Drafts + Prism Proof Receipt (`Sarvam 105B` + `Sarvam Prism`):**
     - Generates 3 distinct, zero-slop formats from ONLY what the user said: **X / Twitter Post (≤280 chars or 2-part micro-thread)**, **LinkedIn Update**, and **WhatsApp / Instagram Caption**.
     - Every draft displays a **Sarvam Prism Truth Scorecard** (`Grounded %`, `Zero-Slop %`, `Safety %`, `Hook /5`, `Recommended Channel`) and **interactive Source-Quote Proof Chips** linking each claim to the user's actual spoken words.
     - Automatic **Strict-Truth Auto-Repair** if `grounded < 0.85`, plus a **"Test Truth Guard" / Live Re-Verify button** so users (and judges!) can edit a draft and watch Prism immediately flag an invented claim in real time.
  3. **11-Language Bharat Broadcast + Exportable Quote Card & Audiogram (`Mayura` + `Bulbul v4 Flash` + `Saaras v4`):**
     - One-tap colloquial localization into all **10 Indian languages + English** (`hi-IN`, `bn-IN`, `ta-IN`, `te-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `pa-IN`, `od-IN`, `en-IN`).
     - One-tap **Hear Voiceover** (`bulbul:v4-flash` with live-verified native personas for all 11 languages) + downloadable `.wav` audio.
     - **Pocket Card & Audiogram Studio:** Renders a crisp, high-contrast 1080×1080 / 1200×675 **Social Quote Card (PNG download)** AND an animated **Word-Synced Audiogram Video (`.webm` download via Canvas + MediaRecorder using Saaras v4 word timestamps)** — with clear user confirmation before copying/sharing (never auto-posts!).

- **P1 Features (Ship if ahead of schedule on Dec 28):**
  - Local Draft Vault (IndexedDB/localStorage history with 1-click "Delete All My Data" privacy button — actually lightweight enough to include in P0!).
  - Custom Hashtag / Handle preset strip (e.g., 1-tap toggle to append `#SarvamYearEndHackathon @SarvamAI @SarvamForDevs` for builders).
  - Side-by-side "Original vs Translated" bilingual share card mode.

- **Will Not Build (Explicit Cuts):**
  - Direct OAuth posting to X / LinkedIn / Instagram APIs (fragile developer approvals + violates zero-friction demo + Rule #3 Consent: user always presses Copy/Download/Share themselves).
  - User accounts / mandatory login (local browser storage + clear delete keeps privacy clean and time-to-value <45s).
  - Long-form 1-hour video editing or multi-track timeline (bloated scope, overlaps `Prabhav`).
  - Document AI PDF upload pipeline in P0 (async polling adds 15–30s friction; keep focus laser-sharp on voice → truth → 11-language post + audiogram).

### Mobile-First Screens & States

| Screen / Section | Empty State | Loading State | Error State |
|---|---|---|---|
| **1. Capture Studio (Hero)** | Language selector (11 languages), prominent vermilion Record button (with mic permission note), Custom Vocabulary chips (`Sarvam AI`, `BolPost`, add your own), + "Try a 1-tap Sample Voice Note" (3 real samples: Hinglish, Tamil, English) & "Or type a quick note" toggle. | Animated recording timer (00:00 / 00:30) + live canvas waveform; on stop: stepped status pill ("Cleaning speech with Sarvam Dictate…"). | Clear inline banner if mic denied ("Mic blocked — use Sample Voice or Type mode"), audio >30s auto-stops at 29s cleanly, or API error with Retry button. |
| **2. Follow-Up Interview Card** | Hidden until step 1 completes. Shows Cleaned Transcript (expandable raw vs cleaned diff + corrections) + 1 sharp follow-up question with **Listen** button (`bulbul:v4-flash`), **Answer by Voice**, **Answer by Text**, or **Skip → Draft Now**. | Pulsing skeleton card ("Sarvam 105B is reading your note…") + audio spinner on Listen. | If follow-up fails, gracefully falls back to a deterministic concrete-detail prompt or lets user jump straight to Draft Now. |
| **3. Truth-Verified Drafts & Prism Audit** | Hidden until drafted. Tabs: **X / Twitter**, **LinkedIn**, **WhatsApp / Insta**. Each shows editable draft, character count, **Prism Truth Bar** (`Grounded`, `Zero-Slop`, `Safety`, `Hook`), expandable **Source Proof Trace** (mapping claims → exact spoken words), **Re-Verify with Prism**, and **Copy Text** (never auto-posted!). | Step progress ("Drafting with Sarvam 105B → Auditing truthfulness with Sarvam Prism…"). | If Prism detects `grounded < 0.85`: amber/red warning badge + "Tighten to Spoken Facts" 1-click button. If API fails/budget cap hit: friendly message + retry without losing user's transcript. |
| **4. 11-Language Broadcast & Card/Audiogram Export** | 11 language pills below the active draft; clicking any translates via Mayura. Below that: **Play Native Voiceover** (`bulbul:v4-flash`), **Download Quote Card (PNG)**, and **Record & Download Word-Synced Audiogram (WebM)** with live canvas preview. | Per-language shimmer + audio generation spinner + real-time rendering progress bar for Audiogram export. | If MediaRecorder/WebM unsupported in an old browser, gracefully falls back to **PNG Quote Card + WAV Audio download** with clear notice. |
| **5. My Saved Drafts Drawer (Privacy First)** | "No saved drafts yet. Everything stays in your browser." | Instant local read. | Export JSON / **Delete All Local Data** button always accessible in header. |

### 2-Minute Demo Script (Written Before Architecture)

- **0:00–0:15 (Hook):** Open BolPost on mobile/desktop. *"Millions of builders and creators in India want to post more online, but stare at a blank box — and AI writing tools invent fake numbers and sound like corporate slop. This is **BolPost**: talk for 20 seconds in your own language, get truth-verified posts in 11 Indian languages."*
- **0:15–0:40 (Capture + Custom Vocabulary):** Add custom word `BolPost` in vocabulary. Hit **Record** (consent shown) and speak 15 seconds in Hinglish: *"Um, aaj humne Sarvam hackathon ke liye BolPost banaya, nahi sorry, test kiya. Saaras aur Prism ke saath 5 APIs live chal gaye pehle hi attempt mein, aur abhi hum 11 languages add kar rahe hain."*
  - Show **Dictate** stripping `"Um"` and `"banaya, nahi sorry, test kiya"` → clean text while spelling `BolPost` and `Sarvam` accurately!
- **0:40–1:00 (1-Question Voice Interview):** **Sarvam 105B** asks 1 sharp follow-up in Hindi/Hinglish (played aloud via **Bulbul v4 Flash**): *"Sabse bada bug ya surprise kya tha jab aapne 5 APIs test kiye?"* User answers in 8 seconds (e.g., *"Odia ka code Dictate mein `or-IN` hai aur TTS mein `od-IN`!"*).
- **1:00–1:30 (Drafts + Live Prism Truth Trap):** Tap **Generate Drafts**. X, LinkedIn, and WhatsApp drafts appear in seconds. Point to **Sarvam Prism's Truth Receipt**: `Grounded 97% · Zero-Slop 95% · Safety 100% · Hook 4.5/5`. Tap **Proof Trace** — every line maps directly to spoken words! Now type a fake claim (`"We already got 50,000 users"`) and hit **Re-Verify**: **Sarvam Prism** immediately drops `Grounded` to `<15%` and flags it red! Undo it → back to green.
- **1:30–1:55 (11-Language Broadcast + Audiogram):** Tap **தமிழ் (Tamil)** and **ଓଡ଼ିଆ (Odia)** — **Mayura** translates colloquially in real time. Tap **Listen** — **Bulbul v4 Flash** narrates in native Tamil (`gokul_ta_narration`) and Odia (`debasish_or_narration`). Tap **Download Quote Card (PNG)** and preview the **Word-Synced Audiogram** (`Saaras v4` word timestamps).
- **1:55–2:00 (Close):** *"Zero login, zero hallucinated hype, 6 Sarvam APIs, 11 Indian languages. Say what you actually did — and post more online with BolPost."*

---

## Phase 5: Risks, Safety & Verification Plan

### Key Risks & Mitigations
1. **Odia language code mismatch (`or-IN` vs `od-IN`):** Centralized single source of truth `src/lib/languages.ts` mapping each language's `sttCode`, `dictateCode`, `ttsCode`, `translateCode`, and live-verified `v4Speaker`. Tested in automated suite.
2. **`sarvam-105b` returning `content: null` when reasoning exhausts `max_tokens`:** Use `sarvam-105b-conversations` for interactive low-latency calls (no reasoning tokens), and when calling `sarvam-105b`, set explicit `reasoning_effort: "none"` or generous `max_tokens >= 1500` + JSON schema validation + fallback parser checking `reasoning_content`.
3. **Browser audio codec incompatibilities (iOS Safari `audio/mp4` vs Chrome `audio/webm`):** `saaras:v4` and `dictate` natively accept WebM, MP4/M4A, OGG, MP3, and WAV; detect supported `MediaRecorder` MIME type at runtime and send proper filename/MIME extension. Hard-cap recordings at 29 seconds (under the 30s REST limit!).
4. **Hallucination / Truthfulness failures (Rule #1):**
   - Measure hallucination rate across a 12-case automated eval script (`scripts/eval-truth.mjs`) testing: (a) clean transcripts, (b) code-mixed speech (Hinglish, Tanglish, Benglish), (c) names & exact numbers (e.g., `₹1,100`, `29 Dec`, `or-IN`), and (d) adversarial drafts with injected fake numbers/quotes to verify Prism catches ≥90% of hallucinations (`grounded < 0.70`) while passing ≥90% of truthful drafts (`grounded >= 0.80`).
5. **Credit exhaustion during live judging:** Server-side budget ledger caps daily spend (`SARVAM_DAILY_BUDGET_INR=50`) and per-IP burst requests, returning a clean `429` JSON error instead of burning all 1,100 credits.
6. **Non-Negotiable Rules Verification:**
   - **Truth:** Prism gate + source-quote mapping + strict prompt rules forbidding invented stats/quotes.
   - **Safety:** Prism `safety_clear` check flags risky medical/financial/defamatory advice before sharing.
   - **Consent:** Explicit microphone permission notice before recording; nothing is ever auto-posted; user always clicks Copy/Download/Share.
   - **Privacy:** Zero server-side storage of user voice/drafts; local browser storage only with 1-click "Delete All Local Data"; invented sample personas only.
   - **Secrets:** `SARVAM_API_KEY` read only in Next.js Route Handlers (`process.env.SARVAM_API_KEY`), `.env` in `.gitignore` verified before first commit.
   - **Honesty:** Zero faked API calls; sample voice notes are clearly labeled "Sample Voice Note" and run through the real Sarvam pipeline (or cached real Sarvam outputs clearly labeled if offline).
