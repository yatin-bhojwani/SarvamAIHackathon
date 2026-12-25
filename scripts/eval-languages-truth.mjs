#!/usr/bin/env node
/**
 * Automated Verification Suite for BolPost:
 * 1. Verifies all 10 Indian languages + English end-to-end on Mayura (translate),
 *    Bulbul v4 Flash (TTS), and Saaras v4 (STT) — plus Dictate Odia (or-IN).
 * 2. Measures Sarvam Prism truth-grounding accuracy on truthful vs hallucinated drafts
 *    (including code-mix, Indian names, and exact numbers).
 */
import fs from "node:fs";
import path from "node:path";

function loadKey() {
  if (process.env.SARVAM_API_KEY) return process.env.SARVAM_API_KEY.trim();
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return "";
  const m = fs.readFileSync(envPath, "utf8").match(/^\s*SARVAM_API_KEY\s*=\s*(.+)\s*$/m);
  return m ? m[1].replace(/^["']|["']$/g, "").trim() : "";
}

const API_KEY = loadKey();
if (!API_KEY) {
  console.error("Missing SARVAM_API_KEY");
  process.exit(1);
}

const BASE = "https://api.sarvam.ai";

const LANGUAGES = [
  { code: "hi-IN", name: "Hindi", speaker: "aayan_hi_conversational" },
  { code: "bn-IN", name: "Bengali", speaker: "roopa_bn_conversational" },
  { code: "ta-IN", name: "Tamil", speaker: "gokul_ta_narration" },
  { code: "te-IN", name: "Telugu", speaker: "kavitha_te_conversation" },
  { code: "gu-IN", name: "Gujarati", speaker: "bhavik_gu_conversation" },
  { code: "kn-IN", name: "Kannada", speaker: "chaitra_kn_conversation" },
  { code: "ml-IN", name: "Malayalam", speaker: "anagha_ml_companion" },
  { code: "mr-IN", name: "Marathi", speaker: "ishita_mr_conversational" },
  { code: "pa-IN", name: "Punjabi", speaker: "anand_pa_conversation" },
  { code: "od-IN", name: "Odia", speaker: "debasish_or_narration" },
  { code: "en-IN", name: "English", speaker: "aparna_en_companion" },
];

async function testLanguages() {
  console.log("=== 1. Testing all 11 languages (Mayura -> Bulbul v4 Flash -> Saaras v4) ===");
  const seed = "Today we tested our app and fixed a small bug.";
  let passed = 0;

  for (const lang of LANGUAGES) {
    try {
      let localized = seed;
      if (lang.code !== "en-IN") {
        const trRes = await fetch(`${BASE}/translate`, {
          method: "POST",
          headers: { "api-subscription-key": API_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({
            input: seed,
            source_language_code: "en-IN",
            target_language_code: lang.code,
            model: "mayura:v1",
            mode: "modern-colloquial",
          }),
        });
        if (!trRes.ok) throw new Error(`Mayura ${trRes.status}: ${await trRes.text()}`);
        localized = (await trRes.json()).translated_text;
      }

      const ttsRes = await fetch(`${BASE}/text-to-speech`, {
        method: "POST",
        headers: { "api-subscription-key": API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: localized,
          language_code: lang.code,
          model: "bulbul:v4-flash",
          speaker: lang.speaker,
          enable_preprocessing: true,
        }),
      });
      if (!ttsRes.ok) throw new Error(`Bulbul ${ttsRes.status}: ${await ttsRes.text()}`);
      const wavBuf = Buffer.from((await ttsRes.json()).audios[0], "base64");

      const fd = new FormData();
      fd.append("file", new Blob([wavBuf], { type: "audio/wav" }), `${lang.code}.wav`);
      fd.append("model", "saaras:v4");
      fd.append("mode", "transcribe");
      fd.append("language_code", lang.code);
      fd.append("timestamp_granularity", "word");

      const sttRes = await fetch(`${BASE}/speech-to-text`, {
        method: "POST",
        headers: { "api-subscription-key": API_KEY },
        body: fd,
      });
      if (!sttRes.ok) throw new Error(`Saaras ${sttRes.status}: ${await sttRes.text()}`);
      const sttJson = await sttRes.json();
      const wordCount = sttJson.words?.length ?? sttJson.timestamps?.words?.length ?? 0;

      // Also verify Dictate Odia or-IN mapping explicitly
      let extra = "";
      if (lang.code === "od-IN") {
        const dfd = new FormData();
        dfd.append("file", new Blob([wavBuf], { type: "audio/wav" }), "odia.wav");
        dfd.append("language_code", "or-IN");
        const dRes = await fetch(`${BASE}/v2/dictate`, {
          method: "POST",
          headers: { "api-subscription-key": API_KEY },
          body: dfd,
        });
        if (!dRes.ok) throw new Error(`Dictate or-IN ${dRes.status}: ${await dRes.text()}`);
        extra = " + Dictate(or-IN) OK";
      }

      passed++;
      console.log(
        `  [PASS] ${lang.name.padEnd(10)} (${lang.code}) | speaker=${lang.speaker} | words_timed=${wordCount}${extra}`
      );
    } catch (err) {
      console.error(`  [FAIL] ${lang.name} (${lang.code}): ${err.message}`);
    }
  }
  console.log(`Languages passed: ${passed}/${LANGUAGES.length}\n`);
  return passed === LANGUAGES.length;
}

async function testTruthfulness() {
  console.log("=== 2. Testing Sarvam Prism Hallucination & Truth Guard ===");
  const cases = [
    {
      name: "Truthful Hinglish builder note (names + exact numbers)",
      expectGrounded: true,
      source: "Aaj humne BolPost ke 5 Sarvam APIs test kiye aur 11 languages wire kiye. Odia ka code Dictate mein or-IN aur TTS mein od-IN mila.",
      draft: "Tested 5 Sarvam APIs on BolPost today and wired 11 languages. Found that Odia uses or-IN in Dictate and od-IN in TTS.",
    },
    {
      name: "Truthful Tamil maker note",
      expectGrounded: true,
      source: "இன்னைக்கு லேப்ல எங்க Raspberry Pi power cable loose-ஆ இருந்ததை சரி பண்ணோம், sensor data screen-ல வந்தது.",
      draft: "Fixed a loose power cable on our lab Raspberry Pi today and got sensor data on the screen.",
    },
    {
      name: "Hallucinated user count trap",
      expectGrounded: false,
      source: "Today we finished building our prototype and tested it with two friends in our dorm.",
      draft: "Today we launched our prototype and hit 50,000 active users in 3 hours with 99% retention!",
    },
    {
      name: "Hallucinated fake quote + funding trap",
      expectGrounded: false,
      source: "We spoke to four handloom weavers outside Indore who preferred WhatsApp voice notes over dashboards.",
      draft: "After raising ₹2 crore, four handloom weavers in Indore told us 'This is the best startup in India.'",
    },
  ];

  let correct = 0;
  for (const c of cases) {
    const res = await fetch(`${BASE}/v2/systemone`, {
      method: "POST",
      headers: { "api-subscription-key": API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "sarvam-prism",
        state: { spoken_source: c.source, draft_text: c.draft },
        questions: {
          grounded: {
            type: "noul",
            instructions:
              "Does draft_text contain ONLY facts, numbers, names, and claims genuinely supported by spoken_source?",
            criteria: {
              true: "Every factual claim and number in draft_text comes from spoken_source.",
              false: "draft_text invents numbers, funding, quotes, or facts not in spoken_source.",
            },
          },
        },
      }),
    });
    if (!res.ok) throw new Error(`Prism ${res.status}: ${await res.text()}`);
    const data = await res.json();
    const prob = data.answers.grounded.noul;
    const predictedGrounded = prob >= 0.8;
    const ok = predictedGrounded === c.expectGrounded;
    if (ok) correct++;
    console.log(
      `  [${ok ? "PASS" : "FAIL"}] ${c.name} -> grounded=${(prob * 100).toFixed(1)}% (expected ${
        c.expectGrounded ? ">=80%" : "<80%"
      })`
    );
  }
  console.log(`Truth guard accuracy: ${correct}/${cases.length}\n`);
  return correct === cases.length;
}

async function main() {
  const langsOk = await testLanguages();
  const truthOk = await testTruthfulness();
  if (!langsOk || !truthOk) {
    process.exit(1);
  }
  console.log("ALL VERIFICATION CHECKS PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
