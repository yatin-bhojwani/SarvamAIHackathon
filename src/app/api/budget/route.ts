import { NextResponse } from "next/server";
import { getBudgetSnapshot } from "@/lib/sarvam";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    budget: getBudgetSnapshot(),
    configured: Boolean(process.env.SARVAM_API_KEY?.trim()),
  });
}
