#!/usr/bin/env node
/**
 * Day-1 Sarvam AI live smoke test across 5 core APIs:
 * 1. Text-to-Speech (bulbul:v4-flash)
 * 2. Speech-to-Text (saaras:v4) — round-tripping the TTS audio
 * 3. Translation (mayura:v1)
 * 4. Chat Completions (sarvam-105b-conversations)
 * 5. Decisions API (sarvam-prism)
 *
 * Reads SARVAM_API_KEY from process.env or local .env (never hardcoded).
 */
import fs from "node:fs";
import path from "node:path";

function loadEnvKey() {
  if (process.env.SARVAM_API_KEY) return process.env.SARVAM_API_KEY.trim();
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return "";
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*SARVAM_API_KEY\s*=\s*(.+)\s*$/);
    if (m) return m[1].replace(/^["']|["']$/g, "").trim();
  }
  return "";
}

const API_KEY = loadEnvKey();
if (!API_KEY) {
  console.error("ERROR: SARVAM_API_KEY is not set in environment or .env");
  process.exit(1);
}

const BASE = "https://api.sarvam.ai";

async function main() {
  console.log("Running Sarvam AI 5-API live smoke test...\n");

  // 1. Bulbul v4 Flash (TTS)
  const ttsRes = await fetch(`${BASE}/text-to-speech`, {
    method: "POST",
    headers: {
      "api-subscription-key": API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: "नमस्ते, आज हमने सरवम हैकाथॉन की शुरुआत की है।",
      language_code: "hi-IN",
      model: "bulbul:v4-flash",
      speaker: "aparna_hi_customer",
      enable_preprocessing: true,
    }),
  });
  if (!ttsRes.ok) throw new Error(`TTS failed (${ttsRes.status}): ${await ttsRes.text()}`);
  const ttsJson = await ttsRes.json();
  const wavBuf = Buffer.from(ttsJson.audios[0], "base64");
  console.log(`[1/5 OK] bulbul:v4-flash TTS -> ${wavBuf.length} bytes WAV`);

  // 2. Saaras v4 (STT) — round-trip the generated WAV
  const sttForm = new FormData();
  sttForm.append("file", new Blob([wavBuf], { type: "audio/wav" }), "smoke.wav");
  sttForm.append("model", "saaras:v4");
  sttForm.append("mode", "transcribe");
  sttForm.append("language_code", "hi-IN");

  const sttRes = await fetch(`${BASE}/speech-to-text`, {
    method: "POST",
    headers: { "api-subscription-key": API_KEY },
    body: sttForm,
  });
  if (!sttRes.ok) throw new Error(`STT failed (${sttRes.status}): ${await sttRes.text()}`);
  const sttJson = await sttRes.json();
  console.log(`[2/5 OK] saaras:v4 STT -> lang=${sttJson.language_code} transcript="${sttJson.transcript}"`);

  // 3. Mayura v1 (Translate)
  const trRes = await fetch(`${BASE}/translate`, {
    method: "POST",
    headers: {
      "api-subscription-key": API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      input: sttJson.transcript,
      source_language_code: "hi-IN",
      target_language_code: "ta-IN",
      model: "mayura:v1",
      mode: "modern-colloquial",
    }),
  });
  if (!trRes.ok) throw new Error(`Translate failed (${trRes.status}): ${await trRes.text()}`);
  const trJson = await trRes.json();
  console.log(`[3/5 OK] mayura:v1 Translate (hi->ta) -> "${trJson.translated_text}"`);

  // 4. Sarvam 105B Conversations (Chat)
  const chatRes = await fetch(`${BASE}/v2/chat/completions`, {
    method: "POST",
    headers: {
      "api-subscription-key": API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "sarvam-105b-conversations",
      messages: [
        {
          role: "system",
          content: "Rewrite the user's spoken update as one concise, natural English sentence without adding any new facts.",
        },
        { role: "user", content: sttJson.transcript },
      ],
      max_tokens: 120,
      temperature: 0.3,
    }),
  });
  if (!chatRes.ok) throw new Error(`Chat failed (${chatRes.status}): ${await chatRes.text()}`);
  const chatJson = await chatRes.json();
  const draft = chatJson.choices?.[0]?.message?.content?.trim();
  console.log(`[4/5 OK] sarvam-105b-conversations Chat -> "${draft}"`);

  // 5. Sarvam Prism (Decisions API — Truthfulness / Grounding Check)
  const prismRes = await fetch(`${BASE}/v2/systemone`, {
    method: "POST",
    headers: {
      "api-subscription-key": API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "sarvam-prism",
      state: {
        source_transcript: sttJson.transcript,
        generated_draft: draft,
      },
      questions: {
        grounded: {
          type: "noul",
          instructions: "Does generated_draft contain ONLY facts stated in source_transcript without inventing new claims?",
          criteria: {
            true: "Every claim in generated_draft is directly supported by source_transcript",
            false: "generated_draft adds facts, numbers, or claims not in source_transcript",
          },
        },
      },
    }),
  });
  if (!prismRes.ok) throw new Error(`Prism failed (${prismRes.status}): ${await prismRes.text()}`);
  const prismJson = await prismRes.json();
  console.log(
    `[5/5 OK] sarvam-prism Decisions -> grounded_prob=${prismJson.answers?.grounded?.noul} (input_tokens=${prismJson.usage?.input_tokens})`
  );

  console.log("\nAll 5 Sarvam APIs verified live!");
}

main().catch((err) => {
  console.error("\nSmoke test FAILED:", err.message);
  process.exit(1);
});
