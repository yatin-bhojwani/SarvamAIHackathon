import { NextRequest, NextResponse } from "next/server";
import {
  assertBudgetAndRateLimit,
  callSarvamPrismAudit,
  getBudgetSnapshot,
  SarvamError,
} from "@/lib/sarvam";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    assertBudgetAndRateLimit(ip, 0.01);

    const body = (await req.json()) as {
      spokenSource?: string;
      draftText?: string;
    };

    const spokenSource = (body.spokenSource || "").trim();
    const draftText = (body.draftText || "").trim();

    if (!spokenSource || !draftText) {
      return NextResponse.json(
        { error: "Both spokenSource and draftText are required for Sarvam Prism verification." },
        { status: 400 }
      );
    }

    const audit = await callSarvamPrismAudit({ spokenSource, draftText });
    return NextResponse.json({
      audit,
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
      { error: "Sarvam Prism verification failed. Please retry." },
      { status: 500 }
    );
  }
}
