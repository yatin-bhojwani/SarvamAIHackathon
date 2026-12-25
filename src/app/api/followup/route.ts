import { NextRequest, NextResponse } from "next/server";
import { LANGUAGE_MAP, normalizeIncomingLanguageCode } from "@/lib/languages";
import { buildFollowUpMessages } from "@/lib/prompts";
import {
  assertBudgetAndRateLimit,
  callSarvamChat,
  extractJsonObject,
  getBudgetSnapshot,
  SarvamError,
} from "@/lib/sarvam";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    assertBudgetAndRateLimit(ip, 0.02);

    const body = (await req.json()) as {
      transcript?: string;
      languageCode?: string;
      vocabulary?: string[];
    };

    const transcript = (body.transcript || "").trim();
    if (transcript.length < 6) {
      return NextResponse.json(
        { error: "Share at least one full sentence before generating a follow-up question." },
        { status: 400 }
      );
    }

    const languageCode = normalizeIncomingLanguageCode(body.languageCode);
    const vocabulary = Array.isArray(body.vocabulary)
      ? body.vocabulary.map(String).filter(Boolean).slice(0, 50)
      : [];

    try {
      const raw = await callSarvamChat({
        model: "sarvam-105b-conversations",
        messages: buildFollowUpMessages({ transcript, languageCode, vocabulary }),
        temperature: 0.4,
        maxTokens: 220,
      });

      const parsed = extractJsonObject<{ question?: string; angle?: string }>(raw);
      const question = parsed?.question?.trim() || raw.replace(/^["']|["']$/g, "").trim();

      return NextResponse.json({
        question: question.slice(0, 220),
        angle: parsed?.angle?.trim() || "Pull out one concrete detail",
        languageCode,
        fallback: false,
        budget: getBudgetSnapshot(),
      });
    } catch (chatErr) {
      if (chatErr instanceof SarvamError && (chatErr.status === 402 || chatErr.status === 403 || chatErr.status === 429)) {
        throw chatErr;
      }
      return NextResponse.json({
        question: LANGUAGE_MAP[languageCode].fallbackFollowUp,
        angle: "Concrete detail prompt (fallback)",
        languageCode,
        fallback: true,
        budget: getBudgetSnapshot(),
      });
    }
  } catch (err) {
    if (err instanceof SarvamError) {
      return NextResponse.json(
        { error: err.message, code: err.code, budget: getBudgetSnapshot() },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Could not generate follow-up question." }, { status: 500 });
  }
}
