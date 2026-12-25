import { NextRequest, NextResponse } from "next/server";
import { normalizeIncomingLanguageCode } from "@/lib/languages";
import {
  assertBudgetAndRateLimit,
  callSarvamSpeak,
  getBudgetSnapshot,
  SarvamError,
} from "@/lib/sarvam";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    assertBudgetAndRateLimit(ip, 0.7);

    const body = (await req.json()) as {
      text?: string;
      languageCode?: string;
      pace?: number;
    };

    const text = (body.text || "").trim();
    if (!text) {
      return NextResponse.json({ error: "Text is required to generate speech." }, { status: 400 });
    }

    const languageCode = normalizeIncomingLanguageCode(body.languageCode);
    const result = await callSarvamSpeak({
      text,
      languageCode,
      pace: typeof body.pace === "number" ? body.pace : 1.03,
    });

    return NextResponse.json({
      audioBase64: result.audioBase64,
      mimeType: "audio/wav",
      speaker: result.speaker,
      languageCode: result.languageCode,
      budget: getBudgetSnapshot(),
    });
  } catch (err) {
    if (err instanceof SarvamError) {
      return NextResponse.json(
        { error: err.message, code: err.code, budget: getBudgetSnapshot() },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Could not synthesize audio." }, { status: 500 });
  }
}
