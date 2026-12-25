import { NextRequest, NextResponse } from "next/server";
import { normalizeIncomingLanguageCode } from "@/lib/languages";
import { buildDraftMessages } from "@/lib/prompts";
import {
  assertBudgetAndRateLimit,
  callSarvamChat,
  callSarvamPrismAudit,
  extractJsonObject,
  getBudgetSnapshot,
  SarvamError,
} from "@/lib/sarvam";
import type { ClaimCitation, PlatformDraft, PlatformId, PrismAudit, TonePreset } from "@/lib/types";

export const runtime = "nodejs";

interface RawDraftItem {
  text?: string;
  claims?: Array<{ claim?: string; sourceQuote?: string }>;
}

interface RawDraftBundle {
  x_post?: RawDraftItem;
  linkedin?: RawDraftItem;
  whatsapp_status?: RawDraftItem;
}

const PLATFORM_META: Array<{ id: PlatformId; label: string }> = [
  { id: "x_post", label: "X / Twitter" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "whatsapp_status", label: "WhatsApp / Insta" },
];

function unavailableAudit(): PrismAudit {
  return {
    grounded: 0,
    noAiSlop: 0,
    safetyClear: 0,
    hookScore: 0,
    hookLabel: "unavailable",
    bestPlatform: "other",
    bestPlatformProb: 0,
    passedTruthGate: false,
    unavailable: true,
    auditedAt: new Date().toISOString(),
  };
}

function normalizeClaims(raw?: Array<{ claim?: string; sourceQuote?: string }>): ClaimCitation[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((c) => ({
      claim: String(c?.claim || "").trim(),
      sourceQuote: String(c?.sourceQuote || "").trim(),
    }))
    .filter((c) => c.claim.length > 0 && c.sourceQuote.length > 0)
    .slice(0, 6);
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    assertBudgetAndRateLimit(ip, 0.08);

    const body = (await req.json()) as {
      spokenSource?: string;
      languageCode?: string;
      vocabulary?: string[];
      tone?: TonePreset;
      includeHackathonTags?: boolean;
      strictRepair?: boolean;
    };

    const spokenSource = (body.spokenSource || "").trim();
    if (spokenSource.length < 8) {
      return NextResponse.json(
        { error: "Record or enter a short note first so BolPost has real facts to draft from." },
        { status: 400 }
      );
    }

    const languageCode = normalizeIncomingLanguageCode(body.languageCode);
    const vocabulary = Array.isArray(body.vocabulary)
      ? body.vocabulary.map(String).filter(Boolean).slice(0, 50)
      : [];
    const tone: TonePreset =
      body.tone === "candid" || body.tone === "storyteller" ? body.tone : "builder";
    const includeHackathonTags = Boolean(body.includeHackathonTags);

    async function generateBundle(strictRepair: boolean): Promise<RawDraftBundle> {
      const raw = await callSarvamChat({
        model: "sarvam-105b-conversations",
        messages: buildDraftMessages({
          spokenSource,
          languageCode,
          vocabulary,
          tone,
          includeHackathonTags,
          strictRepair,
        }),
        temperature: strictRepair ? 0.15 : 0.35,
        maxTokens: 1400,
      });
      const parsed = extractJsonObject<RawDraftBundle>(raw);
      if (parsed && (parsed.x_post?.text || parsed.linkedin?.text || parsed.whatsapp_status?.text)) {
        return parsed;
      }
      // Safe deterministic fallback: use cleaned spoken text directly (never invent facts!)
      const tagSuffix = includeHackathonTags ? "\n\n@SarvamAI @SarvamForDevs #SarvamYearEndHackathon" : "";
      const shortX = spokenSource.slice(0, includeHackathonTags ? 215 : 270);
      return {
        x_post: {
          text: `${shortX}${tagSuffix}`,
          claims: [{ claim: "Direct summary of spoken note", sourceQuote: spokenSource.slice(0, 140) }],
        },
        linkedin: {
          text: `${spokenSource}${tagSuffix}`,
          claims: [{ claim: "Full spoken update", sourceQuote: spokenSource.slice(0, 140) }],
        },
        whatsapp_status: {
          text: spokenSource.slice(0, 235),
          claims: [{ claim: "Short spoken update", sourceQuote: spokenSource.slice(0, 140) }],
        },
      };
    }

    let bundle = await generateBundle(Boolean(body.strictRepair));

    async function auditBundle(b: RawDraftBundle, repaired: boolean): Promise<PlatformDraft[]> {
      return Promise.all(
        PLATFORM_META.map(async ({ id, label }) => {
          const item = b[id];
          const text = (item?.text || spokenSource.slice(0, 260)).trim();
          const claims = normalizeClaims(item?.claims);
          let audit: PrismAudit;
          try {
            audit = await callSarvamPrismAudit({ spokenSource, draftText: text });
          } catch {
            audit = unavailableAudit();
          }
          return {
            platform: id,
            label,
            text,
            claims,
            audit,
            wasAutoRepaired: repaired,
          };
        })
      );
    }

    let drafts = await auditBundle(bundle, Boolean(body.strictRepair));

    // Automatic single-pass strict-truth repair if Prism flags any draft as under-grounded
    const needsRepair =
      !body.strictRepair &&
      drafts.some((d) => !d.audit.unavailable && d.audit.grounded < 0.85);

    if (needsRepair) {
      const repairedBundle = await generateBundle(true);
      const repairedDrafts = await auditBundle(repairedBundle, true);
      // Keep whichever version scored higher on Prism groundedness per platform
      drafts = drafts.map((orig, idx) => {
        const rep = repairedDrafts[idx];
        if (!rep.audit.unavailable && rep.audit.grounded > orig.audit.grounded) {
          return rep;
        }
        return orig;
      });
    }

    return NextResponse.json({
      drafts,
      languageCode,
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
      { error: "Could not draft posts right now. Your spoken transcript is safe — try again." },
      { status: 500 }
    );
  }
}
