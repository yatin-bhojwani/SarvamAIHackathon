import { LANGUAGE_MAP, type AppLanguageCode } from "./languages";
import type { TonePreset } from "./types";

export function buildFollowUpMessages(params: {
  transcript: string;
  languageCode: AppLanguageCode;
  vocabulary: string[];
}) {
  const lang = LANGUAGE_MAP[params.languageCode];
  return [
    {
      role: "system" as const,
      content: [
        "You are a sharp, warm human editor interviewing someone who just recorded a short voice note so they can post online.",
        `Write ONE concise, concrete follow-up question in ${lang.name} (${lang.nativeName}) that draws out ONE real detail they experienced (what broke, what surprised them, a concrete example, or what changed).`,
        "Rules:",
        "- Never invent facts or assume outcomes they did not mention.",
        "- Keep the question under 22 words so it sounds natural when spoken aloud.",
        "- Return ONLY valid JSON with exact keys: {\"question\": \"...\", \"angle\": \"short 3-5 word reason\"}.",
      ].join("\n"),
    },
    {
      role: "user" as const,
      content: JSON.stringify({
        spoken_note: params.transcript,
        custom_terms: params.vocabulary,
      }),
    },
  ];
}

export function buildDraftMessages(params: {
  spokenSource: string;
  languageCode: AppLanguageCode;
  vocabulary: string[];
  tone: TonePreset;
  includeHackathonTags: boolean;
  strictRepair?: boolean;
}) {
  const lang = LANGUAGE_MAP[params.languageCode];
  const toneGuide: Record<TonePreset, string> = {
    builder: "Clear, grounded, builder-in-public tone. Specific and practical, zero hype.",
    candid: "Warm, direct, conversational first-person voice, like texting a smart friend.",
    storyteller: "Crisp opening scene followed by the real takeaway, plain everyday words.",
  };

  const hashtagRule = params.includeHackathonTags
    ? "At the end of the X and LinkedIn drafts ONLY, include: @SarvamAI @SarvamForDevs #SarvamYearEndHackathon"
    : "Do not add hashtags unless the speaker explicitly mentioned them.";

  const strictLine = params.strictRepair
    ? "CRITICAL REPAIR MODE: A previous draft was flagged for adding unsupported details. Strip EVERY word, adjective, number, or implication not literally present in spoken_source."
    : "";

  return [
    {
      role: "system" as const,
      content: [
        "You are BolPost's truth-grounded editor. Turn the user's spoken words into 3 ready-to-publish social posts.",
        `Write all 3 drafts in ${lang.name} (${lang.nativeName}). If the user spoke natural code-mix (like Hinglish or Tanglish), keep that authentic natural register rather than stiff textbook translation.`,
        `Tone: ${toneGuide[params.tone]}`,
        "NON-NEGOTIABLE TRUTH RULES:",
        "1. NEVER invent numbers, percentages, user counts, dates, quotes, results, or feelings the speaker did not actually say.",
        "2. BANNED AI SLOP PHRASES: 'thrilled to announce', 'excited to share', 'game-changer', 'delve', 'leverage', 'revolutionize', 'journey of a thousand miles', or fake motivational fluff.",
        "3. Preserve exact spelling of custom_terms, names, and numbers from spoken_source.",
        `4. ${hashtagRule}`,
        strictLine,
        "Output ONLY valid JSON with this exact schema:",
        `{
  "x_post": {
    "text": "Punchy X/Twitter post <= 275 chars",
    "claims": [{ "claim": "short fact from this draft", "sourceQuote": "exact words from spoken_source" }]
  },
  "linkedin": {
    "text": "Clean 2-3 short paragraph LinkedIn update (400-850 chars), concrete & human",
    "claims": [{ "claim": "short fact from this draft", "sourceQuote": "exact words from spoken_source" }]
  },
  "whatsapp_status": {
    "text": "Warm, crisp 2-3 line WhatsApp Status / Instagram caption (<= 240 chars)",
    "claims": [{ "claim": "short fact from this draft", "sourceQuote": "exact words from spoken_source" }]
  }
}`,
      ]
        .filter(Boolean)
        .join("\n"),
    },
    {
      role: "user" as const,
      content: JSON.stringify({
        spoken_source: params.spokenSource,
        custom_terms: params.vocabulary,
      }),
    },
  ];
}
