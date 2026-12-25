import { NextRequest, NextResponse } from "next/server";
import { LANGUAGE_MAP, normalizeIncomingLanguageCode } from "@/lib/languages";
import {
  assertBudgetAndRateLimit,
  callSarvamChat,
  callSarvamPrismWorkoutAudit,
  extractJsonObject,
  getBudgetSnapshot,
  SarvamError,
} from "@/lib/sarvam";
import { FALLBACK_MOVES_CLASSICAL, FALLBACK_MOVES_GENTLE } from "@/lib/vyayam-data";
import type { ExerciseMotion, GeneratedWorkout, WorkoutMove, WorkoutSafetyAudit } from "@/lib/types";

export const runtime = "nodejs";

const VALID_MOTIONS: Set<ExerciseMotion> = new Set(["dand", "baithak", "surya", "plank", "stretch", "jacks"]);

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    assertBudgetAndRateLimit(ip, 0.06);

    const body = (await req.json()) as {
      prompt?: string;
      languageCode?: string;
      minutes?: number;
    };

    const userPrompt = (body.prompt || "").trim();
    if (userPrompt.length < 3) {
      return NextResponse.json(
        { error: "Tell the Guru your energy, time, or any ache so we can craft your session." },
        { status: 400 }
      );
    }

    const languageCode = normalizeIncomingLanguageCode(body.languageCode);
    const langCfg = LANGUAGE_MAP[languageCode];
    const minutes = Math.min(20, Math.max(3, Number(body.minutes || 5)));

    // 1. Sarvam Prism real-time injury/pain safety & style classifier
    let audit: WorkoutSafetyAudit;
    try {
      audit = await callSarvamPrismWorkoutAudit(userPrompt);
    } catch {
      const painFallback = /pain|hurt|ache|dard|injury|knee|back|sprain|ghutn|kamar|வலி|నొప్పి/i.test(userPrompt);
      audit = {
        injuryOrPainDetected: painFallback,
        injuryProb: painFallback ? 0.9 : 0.05,
        energyScore: 2.5,
        energyLabel: "moderate",
        recommendedStyle: painFallback ? "gentle_mobility" : "dand_baithak",
        safeToProceed: true,
        unavailable: true,
      };
    }

    // 2. Sarvam 105B generates the tailored Indian Vyayam circuit
    const safetyDirective = audit.injuryOrPainDetected
      ? "CRITICAL SAFETY OVERRIDE: The user mentioned pain or discomfort. DO NOT include squats (baithak), lunges, jumping jacks, or high-impact moves. Generate ONLY gentle, low-impact mobility, wall push-ups, or breathing stretches, and include a clear reminder to stop if pain increases and consult a doctor if persistent."
      : "Blend authentic Indian bodyweight movements (Dand / Hindu push-ups, Baithak / Indian squats, Surya Namaskar stretches, Kumbhakasana plank) with clear, safe form cues.";

    const raw = await callSarvamChat({
      messages: [
        {
          role: "system",
          content: [
            "You are the warm, grounded, inspiring Guru of VyayamShala (classical Indian fitness hall).",
            `Write title, guruIntro, safetyNote, each move's cue, and guruOutro naturally in ${langCfg.name} (${langCfg.nativeName}).`,
            safetyDirective,
            "Keep guruIntro and each cue crisp (under 24 words) so they sound vivid and motivating when spoken aloud by Bulbul TTS.",
            "Create 4 or 5 moves totaling roughly the requested duration (30–45 seconds per move).",
            "Return ONLY valid JSON matching:",
            `{
  "title": "Short energetic Indian workout title",
  "guruIntro": "1-2 warm motivating sentences from the Akhada Guru",
  "safetyNote": "Short practical safety note (mandatory medical caution if pain was mentioned)",
  "moves": [
    {
      "id": "m1",
      "name": "Move name in user's language",
      "sanskritName": "Short Sanskrit/Indian name e.g. साधारण दंड",
      "durationSec": 35,
      "repsHint": "e.g. 10-12 steady reps",
      "cue": "Spoken coaching cue under 22 words",
      "motion": "dand|baithak|surya|plank|stretch|jacks",
      "lowImpactSafe": true
    }
  ],
  "guruOutro": "1 celebratory closing line when the session finishes"
}`,
          ].join("\n"),
        },
        {
          role: "user",
          content: JSON.stringify({
            user_request: userPrompt,
            target_minutes: minutes,
            prism_detected_pain: audit.injuryOrPainDetected,
            prism_recommended_style: audit.recommendedStyle,
          }),
        },
      ],
      temperature: 0.35,
      maxTokens: 1300,
    });

    interface RawWorkoutJson {
      title?: string;
      guruIntro?: string;
      safetyNote?: string;
      moves?: Array<Partial<WorkoutMove>>;
      guruOutro?: string;
    }

    const parsed = extractJsonObject<RawWorkoutJson>(raw);
    const fallbackMoves = audit.injuryOrPainDetected ? FALLBACK_MOVES_GENTLE : FALLBACK_MOVES_CLASSICAL;

    let moves: WorkoutMove[] =
      Array.isArray(parsed?.moves) && parsed.moves.length >= 2
        ? parsed.moves.slice(0, 6).map((m, i) => {
            let motion: ExerciseMotion =
              m.motion && VALID_MOTIONS.has(m.motion as ExerciseMotion)
                ? (m.motion as ExerciseMotion)
                : audit.injuryOrPainDetected
                  ? "stretch"
                  : "dand";
            // Hard safety enforcement: never allow squats/jacks if Prism flagged pain
            if (audit.injuryOrPainDetected && (motion === "baithak" || motion === "jacks")) {
              motion = "stretch";
            }
            return {
              id: m.id || `m${i + 1}`,
              name: String(m.name || `Move ${i + 1}`).trim(),
              sanskritName: String(m.sanskritName || "व्यायाम").trim(),
              durationSec: Math.min(60, Math.max(20, Number(m.durationSec || 35))),
              repsHint: String(m.repsHint || "Steady pace").trim(),
              cue: String(m.cue || "Breathe steadily and move with control.").trim(),
              motion,
              lowImpactSafe: audit.injuryOrPainDetected ? true : Boolean(m.lowImpactSafe ?? true),
            };
          })
        : fallbackMoves;

    if (audit.injuryOrPainDetected) {
      moves = moves.filter((m) => m.motion !== "baithak" && m.motion !== "jacks");
      if (moves.length === 0) moves = FALLBACK_MOVES_GENTLE;
    }

    const totalSec = moves.reduce((acc, m) => acc + m.durationSec, 0);

    const workout: GeneratedWorkout = {
      id: `wk-${Date.now()}`,
      title: parsed?.title?.trim() || (audit.injuryOrPainDetected ? "Saumya Mobility Flow" : "Akhada Dand-Baithak"),
      guruIntro:
        parsed?.guruIntro?.trim() ||
        (audit.injuryOrPainDetected
          ? "Easy and safe today — we swapped out jumps and squats so your joints stay protected."
          : "Step onto the mat! Five focused minutes of classical Indian strength starts now."),
      languageCode,
      totalMinutes: Math.max(1, Math.round(totalSec / 60)),
      adaptedForPain: audit.injuryOrPainDetected,
      safetyNote:
        parsed?.safetyNote?.trim() ||
        (audit.injuryOrPainDetected
          ? "Adapted for low impact because pain was mentioned. Stop immediately if discomfort worsens and consult a doctor."
          : "Move within a comfortable range of motion and breathe steadily throughout."),
      moves,
      audit,
      guruOutro: parsed?.guruOutro?.trim() || "Shabash! Consistency builds real strength — drink a glass of water now.",
    };

    return NextResponse.json({
      workout,
      budget: getBudgetSnapshot(),
    });
  } catch (err) {
    if (err instanceof SarvamError) {
      return NextResponse.json(
        { error: err.message, code: err.code, budget: getBudgetSnapshot() },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Could not craft your workout right now. Try again." }, { status: 500 });
  }
}
