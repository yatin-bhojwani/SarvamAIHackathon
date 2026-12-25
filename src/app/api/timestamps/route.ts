import { NextRequest, NextResponse } from "next/server";
import { normalizeIncomingLanguageCode } from "@/lib/languages";
import {
  assertBudgetAndRateLimit,
  callSarvamSaaras,
  getBudgetSnapshot,
  SarvamError,
} from "@/lib/sarvam";

export const runtime = "nodejs";

/**
 * Uses Saaras v4 (`timestamp_granularity="word"`) on generated or recorded audio
 * to return exact word-level timings for karaoke-synced Audiogram Card playback & export.
 */
export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    assertBudgetAndRateLimit(ip, 0.2);

    const body = (await req.json()) as {
      audioBase64?: string;
      languageCode?: string;
      fallbackText?: string;
      durationSeconds?: number;
    };

    if (!body.audioBase64) {
      return NextResponse.json({ error: "audioBase64 is required." }, { status: 400 });
    }

    const languageCode = normalizeIncomingLanguageCode(body.languageCode);
    const wavBuffer = Buffer.from(body.audioBase64, "base64");
    const blob = new Blob([wavBuffer], { type: "audio/wav" });

    try {
      const stt = await callSarvamSaaras({
        audioBlob: blob,
        filename: "voiceover.wav",
        languageCode,
        mode: "transcribe",
        withWordTimestamps: true,
      });

      if (stt.words.length > 0) {
        return NextResponse.json({
          words: stt.words,
          transcript: stt.transcript,
          timingMode: "saaras_word_timestamps",
          budget: getBudgetSnapshot(),
        });
      }
    } catch (err) {
      if (err instanceof SarvamError && (err.status === 402 || err.status === 403)) {
        throw err;
      }
      // Fall through to honest duration-based estimation if word timestamps unavailable
    }

    const tokens = (body.fallbackText || "").trim().split(/\s+/).filter(Boolean);
    const totalDur = Math.max(2, Number(body.durationSeconds || tokens.length * 0.36));
    const step = tokens.length > 0 ? totalDur / tokens.length : 0.4;
    const estimated = tokens.map((word, idx) => ({
      word,
      start: Number((idx * step).toFixed(2)),
      end: Number(((idx + 1) * step).toFixed(2)),
    }));

    return NextResponse.json({
      words: estimated,
      transcript: body.fallbackText || "",
      timingMode: "estimated",
      budget: getBudgetSnapshot(),
    });
  } catch (err) {
    if (err instanceof SarvamError) {
      return NextResponse.json(
        { error: err.message, code: err.code, budget: getBudgetSnapshot() },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Could not align word timestamps." }, { status: 500 });
  }
}
