# VyayamShala (व्यायामशाला) — Leaderboard & API Proof Map

**Track:** Resolution 02 — Hit the Gym (*"Build a fitness or health habit app."*)

## Sarvam AI Products Used in Code

| # | Sarvam Product | Model / Endpoint | File Path | Real Job |
|---|---|---|---|---|
| 1 | **Sarvam Dictate** | `POST /v2/dictate` | `src/app/api/capture/route.ts` | Cleans spoken meals & workout notes with Indian dish/exercise vocabulary (`or-IN` for Odia) |
| 2 | **Saaras v4 (STT)** | `saaras:v4` (`POST /speech-to-text`) | `src/app/api/capture/route.ts` | Verbatim speech fallback with keyterms (`od-IN` for Odia) |
| 3 | **Sarvam Token Factory Vision** | `gemma4` (`POST /v2/chat/completions`) | `src/app/api/meal/route.ts` | Live photo scanner for Indian thalis, tiffins, and canteen plates |
| 4 | **Sarvam 105B** | `sarvam-105b-conversations` (`POST /v2/chat/completions`) | `src/app/api/workout/route.ts`, `src/app/api/meal/route.ts` | Tailored Indian Dand-Baithak/Surya workouts & ₹15–₹40 Indian protein swaps |
| 5 | **Sarvam Prism** | `sarvam-prism` (`POST /v2/systemone`) | `src/app/api/workout/route.ts`, `src/app/api/meal/route.ts` | Real-time knee/back pain safety override + meal protein/safety audit |
| 6 | **Mayura (Translate)** | `mayura:v1` (`POST /translate`) | `src/app/api/localize/route.ts` | Colloquial translation across all 10 Indian languages + English |
| 7 | **Bulbul v4 Flash (TTS)** | `bulbul:v4-flash` (`POST /text-to-speech`) | `src/app/api/speak/route.ts` | Live Akhada Guru voice coaching & Aahar advice across all 11 native personas |

## 10 Indian Languages + English Verified
`hi-IN`, `bn-IN`, `ta-IN`, `te-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `pa-IN`, `od-IN` (`or-IN` on Dictate), `en-IN`.
