import { NextRequest, NextResponse } from "next/server";
import { normalizeIncomingLanguageCode } from "@/lib/languages";
import {
  assertBudgetAndRateLimit,
  callSarvamDictate,
  callSarvamSaaras,
  getBudgetSnapshot,
  SarvamError,
} from "@/lib/sarvam";

export const runtime = "nodejs";

function getClientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export async function POST(req: NextRequest) {
  try {
    assertBudgetAndRateLimit(getClientIp(req), 0.25);

    const formData = await req.formData();
    const file = formData.get("file");
    const rawLang = String(formData.get("languageCode") || "auto");
    const rawVocab = String(formData.get("vocabulary") || "[]");
    const modeParam = String(formData.get("mode") || "codemix");
    const mode = modeParam === "transcribe" ? "transcribe" : "codemix";

    if (!(file instanceof Blob) || file.size === 0) {
      return NextResponse.json(
        { error: "No audio clip was received. Record for at least 2 seconds and try again." },
        { status: 400 }
      );
    }

    if (file.size > 9 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Audio clip is larger than 9 MB. Keep recordings under 30 seconds." },
        { status: 400 }
      );
    }

    let vocabulary: string[] = [];
    try {
      const parsed = JSON.parse(rawVocab);
      if (Array.isArray(parsed)) {
        vocabulary = parsed.map((x) => String(x)).filter(Boolean).slice(0, 100);
      }
    } catch {
      vocabulary = [];
    }

    const languageCode = rawLang === "auto" ? "auto" : normalizeIncomingLanguageCode(rawLang);
    const filename = file instanceof File && file.name ? file.name : "voice-note.webm";

    // Primary: Sarvam Dictate (filler cleanup + custom vocabulary corrections)
    try {
      const dictate = await callSarvamDictate({
        audioBlob: file,
        filename,
        languageCode,
        vocabulary,
        mode,
      });

      if (dictate.text) {
        return NextResponse.json({
          rawTranscript: dictate.transcript,
          cleanedText: dictate.text,
          languageCode: normalizeIncomingLanguageCode(dictate.languageCode),
          corrections: dictate.corrections,
          degraded: dictate.degraded,
          durationSeconds: dictate.durationSeconds,
          provider: "dictate",
          budget: getBudgetSnapshot(),
        });
      }
    } catch (dictateErr) {
      if (dictateErr instanceof SarvamError && (dictateErr.status === 402 || dictateErr.status === 403)) {
        throw dictateErr;
      }
      // Fall through to Saaras v4 fallback
    }

    // Fallback: Saaras v4 REST STT with keyterms
    const stt = await callSarvamSaaras({
      audioBlob: file,
      filename,
      languageCode: languageCode === "auto" ? "unknown" : languageCode,
      mode,
      keyterms: vocabulary.slice(0, 50),
    });

    if (!stt.transcript) {
      return NextResponse.json(
        { error: "No speech was detected in that clip. Try speaking closer to the mic." },
        { status: 422 }
      );
    }

    return NextResponse.json({
      rawTranscript: stt.transcript,
      cleanedText: stt.transcript,
      languageCode: normalizeIncomingLanguageCode(stt.languageCode),
      corrections: [],
      degraded: "fallback_to_saaras",
      provider: "saaras",
      budget: getBudgetSnapshot(),
    });
  } catch (err) {
    if (err instanceof SarvamError) {
      return NextResponse.json(
        { error: err.message, code: err.code, budget: getBudgetSnapshot() },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Could not transcribe audio clip. Please try again." },
      { status: 500 }
    );
  }
}
