import { NextRequest, NextResponse } from "next/server";
import { normalizeIncomingLanguageCode } from "@/lib/languages";
import {
  assertBudgetAndRateLimit,
  callSarvamTranslate,
  getBudgetSnapshot,
  SarvamError,
} from "@/lib/sarvam";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    assertBudgetAndRateLimit(ip, 0.65);

    const body = (await req.json()) as {
      text?: string;
      sourceLanguageCode?: string;
      targetLanguageCode?: string;
      mode?: "modern-colloquial" | "code-mixed" | "formal";
    };

    const text = (body.text || "").trim();
    if (!text) {
      return NextResponse.json({ error: "Text is required for translation." }, { status: 400 });
    }
    if (text.length > 2500) {
      return NextResponse.json(
        { error: "Text exceeds 2,500 characters. Shorten the post before translating." },
        { status: 400 }
      );
    }

    const sourceLanguageCode =
      !body.sourceLanguageCode || body.sourceLanguageCode === "auto"
        ? "auto"
        : normalizeIncomingLanguageCode(body.sourceLanguageCode);
    const targetLanguageCode = normalizeIncomingLanguageCode(body.targetLanguageCode);
    const mode =
      body.mode === "code-mixed" || body.mode === "formal" ? body.mode : "modern-colloquial";

    if (sourceLanguageCode !== "auto" && sourceLanguageCode === targetLanguageCode) {
      return NextResponse.json({
        translatedText: text,
        targetLanguageCode,
        model: "mayura:v1",
        budget: getBudgetSnapshot(),
      });
    }

    const result = await callSarvamTranslate({
      text,
      sourceLanguageCode,
      targetLanguageCode,
      mode,
    });

    return NextResponse.json({
      translatedText: result.translatedText,
      targetLanguageCode,
      model: result.model,
      budget: getBudgetSnapshot(),
    });
  } catch (err) {
    if (err instanceof SarvamError) {
      return NextResponse.json(
        { error: err.message, code: err.code, budget: getBudgetSnapshot() },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Translation failed. Please retry." }, { status: 500 });
  }
}
