import { NextRequest, NextResponse } from "next/server";
import { LANGUAGE_MAP, normalizeIncomingLanguageCode } from "@/lib/languages";
import {
  assertBudgetAndRateLimit,
  callSarvamChat,
  callSarvamPrismMealAudit,
  callSarvamVisionFood,
  extractJsonObject,
  getBudgetSnapshot,
  SarvamError,
} from "@/lib/sarvam";
import type { MealAnalysis, MealAudit, ThaliItem } from "@/lib/types";

export const runtime = "nodejs";

interface RawMealJson {
  inputSummary?: string;
  items?: Array<Partial<ThaliItem>>;
  guruVerdict?: string;
  indianProteinSwap?: string;
  swapProteinBoostGrams?: number;
}

const VALID_CATS = new Set<ThaliItem["category"]>(["protein", "carb", "veg", "fat_sweet"]);

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    assertBudgetAndRateLimit(ip, 0.15);

    const body = (await req.json()) as {
      mealText?: string;
      imageDataUri?: string;
      languageCode?: string;
      sourceMode?: "voice" | "photo" | "preset" | "typed";
    };

    const mealText = (body.mealText || "").trim();
    const imageDataUri = (body.imageDataUri || "").trim();
    if (!mealText && !imageDataUri) {
      return NextResponse.json(
        { error: "Speak your meal, upload a thali photo, or pick a preset plate first." },
        { status: 400 }
      );
    }

    if (imageDataUri && !imageDataUri.startsWith("data:image/")) {
      return NextResponse.json({ error: "Invalid image format. Upload a PNG, JPEG, or WebP photo." }, { status: 400 });
    }
    if (imageDataUri.length > 6 * 1024 * 1024) {
      return NextResponse.json({ error: "Image is too large. Please upload a photo under 4 MB." }, { status: 400 });
    }

    const languageCode = normalizeIncomingLanguageCode(body.languageCode);
    const langCfg = LANGUAGE_MAP[languageCode];
    const sourceMode = imageDataUri ? "photo" : body.sourceMode ?? "typed";

    let rawJsonText: string;
    if (imageDataUri) {
      // Real Indian Thali / Food Photo analysis via Sarvam Token Factory Vision (gemma4)
      rawJsonText = await callSarvamVisionFood({
        imageDataUri,
        userNote: mealText || undefined,
        languageName: langCfg.name,
        languageNative: langCfg.nativeName,
      });
    } else {
      // Spoken/typed Indian meal analysis via Sarvam 105B Conversations
      rawJsonText = await callSarvamChat({
        messages: [
          {
            role: "system",
            content: [
              "You are the Aahar (Indian nutrition) Guru at VyayamShala.",
              `Write guruVerdict and indianProteinSwap naturally in ${langCfg.name} (${langCfg.nativeName}).`,
              "HONESTY & SAFETY RULES:",
              "- Only break down foods actually mentioned by the user; do NOT invent extra dishes.",
              "- Use realistic Indian portion estimates (1 roti ~3g protein/85 kcal, 1 katori cooked dal ~6g protein/130 kcal, 1 boiled egg ~6g protein/75 kcal, 1 idli ~2g protein/60 kcal, 100g paneer ~18g protein).",
              "- Give ONE practical, affordable Indian protein upgrade (e.g., 2 boiled eggs, 100g roasted chana, 1 glass sattu, 1 bowl dahi + sprouts, soya chunks, paneer bhurji) without shaming the user or recommending starvation.",
              "Return ONLY valid JSON matching:",
              `{
  "inputSummary": "Short clean summary of the meal",
  "items": [
    {
      "name": "Dish name",
      "portion": "e.g. 3 rotis / 1 katori",
      "proteinGrams": 9,
      "carbsGrams": 45,
      "caloriesEst": 255,
      "category": "protein|carb|veg|fat_sweet"
    }
  ],
  "guruVerdict": "2 warm, honest sentences on this plate's protein and energy balance",
  "indianProteinSwap": "One concrete ₹15-₹40 Indian protein addition",
  "swapProteinBoostGrams": 12
}`,
            ].join("\n"),
          },
          { role: "user", content: mealText },
        ],
        temperature: 0.25,
        maxTokens: 1100,
      });
    }

    const parsed = extractJsonObject<RawMealJson>(rawJsonText);
    const items: ThaliItem[] = Array.isArray(parsed?.items)
      ? parsed.items.slice(0, 10).map((it) => ({
          name: String(it.name || "Indian Dish").trim(),
          portion: String(it.portion || "1 serving").trim(),
          proteinGrams: Math.max(0, Math.round(Number(it.proteinGrams || 0))),
          carbsGrams: Math.max(0, Math.round(Number(it.carbsGrams || 0))),
          caloriesEst: Math.max(0, Math.round(Number(it.caloriesEst || 0))),
          category:
            it.category && VALID_CATS.has(it.category as ThaliItem["category"])
              ? (it.category as ThaliItem["category"])
              : "carb",
        }))
      : [];

    const totalProteinGrams = items.reduce((s, i) => s + i.proteinGrams, 0);
    const totalCarbsGrams = items.reduce((s, i) => s + i.carbsGrams, 0);
    const totalCaloriesEst = items.reduce((s, i) => s + i.caloriesEst, 0);
    const guruVerdict =
      parsed?.guruVerdict?.trim() ||
      "Rough estimate logged! Pair Indian carbs like roti or rice with a strong protein anchor to recover well after workouts.";
    const indianProteinSwap =
      parsed?.indianProteinSwap?.trim() ||
      "Add 1 glass salted sattu, 100g roasted chana, or 2 boiled eggs for an easy ~12g protein lift.";
    const swapProteinBoostGrams = Math.min(35, Math.max(4, Math.round(Number(parsed?.swapProteinBoostGrams || 12))));

    // Sarvam Prism Meal Quality + Non-Shaming Safety Audit
    let audit: MealAudit;
    try {
      audit = await callSarvamPrismMealAudit({
        mealSummary: parsed?.inputSummary || mealText || "Uploaded plate photo",
        proteinGrams: totalProteinGrams,
        verdictAndSwap: `${guruVerdict} ${indianProteinSwap}`,
      });
    } catch {
      audit = {
        proteinScore: totalProteinGrams >= 25 ? 3.5 : totalProteinGrams >= 15 ? 2.2 : 1.0,
        proteinLabel: totalProteinGrams >= 25 ? "good" : totalProteinGrams >= 15 ? "moderate" : "low",
        balancedPlate: totalProteinGrams >= 15,
        balancedProb: totalProteinGrams >= 15 ? 0.72 : 0.35,
        safeAdvice: true,
        unavailable: true,
      };
    }

    const analysis: MealAnalysis = {
      id: `meal-${Date.now()}`,
      createdAt: new Date().toISOString(),
      languageCode,
      sourceMode,
      inputSummary: parsed?.inputSummary?.trim() || mealText || "Scanned Thali Photo",
      items,
      totalProteinGrams,
      totalCarbsGrams,
      totalCaloriesEst,
      guruVerdict,
      indianProteinSwap,
      swapProteinBoostGrams,
      audit,
    };

    return NextResponse.json({
      analysis,
      budget: getBudgetSnapshot(),
    });
  } catch (err) {
    if (err instanceof SarvamError) {
      return NextResponse.json(
        { error: err.message, code: err.code, budget: getBudgetSnapshot() },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Could not analyze that meal right now. Try again." }, { status: 500 });
  }
}
