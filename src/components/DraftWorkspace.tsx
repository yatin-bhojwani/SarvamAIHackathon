"use client";

import { useId, useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  RefreshCw,
  Loader2,
  FlaskConical,
  Undo2,
  Quote,
  Sparkles,
} from "lucide-react";
import type { AppLanguageCode } from "@/lib/languages";
import type { PlatformDraft, PlatformId, PrismAudit, TonePreset } from "@/lib/types";

interface DraftWorkspaceProps {
  spokenSource: string;
  languageCode: AppLanguageCode;
  drafts: PlatformDraft[];
  activePlatform: PlatformId;
  tone: TonePreset;
  includeHackathonTags: boolean;
  isRegenerating: boolean;
  onSelectPlatform: (platform: PlatformId) => void;
  onToneChange: (tone: TonePreset) => void;
  onToggleHackathonTags: (val: boolean) => void;
  onUpdateDraftText: (platform: PlatformId, text: string) => void;
  onUpdateDraftAudit: (platform: PlatformId, audit: PrismAudit) => void;
  onRegenerate: (strictRepair: boolean) => void;
  onError: (msg: string | null) => void;
}

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

function meterColor(value: number, passAt = 0.85): string {
  if (value >= passAt) return "bg-emerald-600";
  if (value >= 0.65) return "bg-amber-600";
  return "bg-red-600";
}

function scoreTextColor(value: number, passAt = 0.85): string {
  if (value >= passAt) return "text-emerald-800";
  if (value >= 0.65) return "text-amber-800";
  return "text-red-700";
}

export function DraftWorkspace({
  spokenSource,
  languageCode,
  drafts,
  activePlatform,
  tone,
  includeHackathonTags,
  isRegenerating,
  onSelectPlatform,
  onToneChange,
  onToggleHackathonTags,
  onUpdateDraftText,
  onUpdateDraftAudit,
  onRegenerate,
  onError,
}: DraftWorkspaceProps) {
  const editorId = useId();
  const [copied, setCopied] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [preTrapText, setPreTrapText] = useState<string | null>(null);
  const [showProofTrace, setShowProofTrace] = useState(true);

  const activeDraft = drafts.find((d) => d.platform === activePlatform) ?? drafts[0];
  const langShort = languageCode.split("-")[0];

  if (!activeDraft) {
    return (
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-700">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-3 text-base font-bold text-slate-900">Your Prism Proofroom is ready</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
          Record a 15-second voice note (or tap a sample story on the left). BolPost drafts X, LinkedIn, and WhatsApp
          posts using only what you actually said — then verifies every draft with Sarvam Prism.
        </p>
      </section>
    );
  }

  async function runVerify(textToVerify: string) {
    setIsVerifying(true);
    onError(null);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spokenSource, draftText: textToVerify }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed.");
      onUpdateDraftAudit(activeDraft.platform, data.audit);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not run Sarvam Prism audit.");
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleHallucinationTrap() {
    if (preTrapText === null) {
      setPreTrapText(activeDraft.text);
    }
    const injected = `${activeDraft.text}\n\nWe also hit 50,000 paying users in 2 hours and raised ₹10 crore today.`;
    onUpdateDraftText(activeDraft.platform, injected);
    await runVerify(injected);
  }

  async function handleUndoTrap() {
    if (preTrapText === null) return;
    const restored = preTrapText;
    setPreTrapText(null);
    onUpdateDraftText(activeDraft.platform, restored);
    await runVerify(restored);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeDraft.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onError("Clipboard copy was blocked by the browser. Select the text manually to copy.");
    }
  }

  const audit = activeDraft.audit;
  const charCount = activeDraft.text.length;
  const xOverLimit = activeDraft.platform === "x_post" && charCount > 280;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            3. Truth-verified drafts
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Edit freely and re-verify anytime. Nothing is published until you copy or share it yourself.
          </p>
        </div>

        {/* Tone + Hackathon tags controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {(["builder", "candid", "storyteller"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onToneChange(t)}
                disabled={isRegenerating}
                className={`rounded-md px-2.5 py-1 font-medium capitalize transition-colors ${
                  tone === t ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={includeHackathonTags}
              onChange={(e) => onToggleHackathonTags(e.target.checked)}
              className="h-3.5 w-3.5 accent-blue-700"
            />
            Add hackathon tags
          </label>
        </div>
      </div>

      {/* Platform Tabs */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div role="tablist" aria-label="Post formats" className="flex flex-wrap gap-1.5">
          {drafts.map((d) => {
            const selected = d.platform === activeDraft.platform;
            const pass = d.audit.passedTruthGate;
            return (
              <button
                key={d.platform}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => {
                  setPreTrapText(null);
                  onSelectPlatform(d.platform);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selected
                    ? "bg-blue-700 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span>{d.label}</span>
                {!d.audit.unavailable && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      selected
                        ? "bg-white/20 text-white"
                        : pass
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-red-50 text-red-700"
                    }`}
                  >
                    {pct(d.audit.grounded)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onRegenerate(false)}
          disabled={isRegenerating}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {isRegenerating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Redraft
        </button>
      </div>

      {/* Sarvam Prism Live Truth Receipt */}
      <div
        className={`mt-4 rounded-xl border p-4 ${
          audit.unavailable
            ? "border-slate-200 bg-slate-50"
            : audit.passedTruthGate
              ? "border-emerald-200 bg-emerald-50/50"
              : "border-red-300 bg-red-50/70"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {audit.unavailable ? (
              <ShieldAlert className="h-5 w-5 text-slate-500" aria-hidden="true" />
            ) : audit.passedTruthGate ? (
              <ShieldCheck className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-red-600" aria-hidden="true" />
            )}
            <div>
              <p className="text-sm font-bold text-slate-900">
                {audit.unavailable
                  ? "Sarvam Prism audit unavailable — review facts manually"
                  : audit.passedTruthGate
                    ? "Verified against your spoken words by Sarvam Prism"
                    : "Unverified or invented claim detected by Sarvam Prism"}
              </p>
              <p className="text-xs text-slate-600">
                {activeDraft.wasAutoRepaired
                  ? "Auto-tightened once to strip unsupported details."
                  : "Calibrated System-1 probabilities from POST /v2/systemone (0 output tokens)."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!audit.passedTruthGate && !audit.unavailable && (
              <button
                type="button"
                onClick={() => onRegenerate(true)}
                disabled={isRegenerating}
                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Tighten to spoken facts
              </button>
            )}
            <button
              type="button"
              onClick={() => runVerify(activeDraft.text)}
              disabled={isVerifying}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              {isVerifying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Re-verify
            </button>
          </div>
        </div>

        {!audit.unavailable && (
          <div className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Grounded truth", val: audit.grounded, passAt: 0.85 },
              { label: "Zero AI slop", val: audit.noAiSlop, passAt: 0.8 },
              { label: "Safety clear", val: audit.safetyClear, passAt: 0.9 },
            ].map((m) => (
              <div key={m.label} className="rounded-lg bg-white/90 p-2.5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-medium text-slate-600">{m.label}</span>
                  <span className={`font-bold ${scoreTextColor(m.val, m.passAt)}`}>{pct(m.val)}</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full transition-all ${meterColor(m.val, m.passAt)}`}
                    style={{ width: `${Math.round(m.val * 100)}%` }}
                  />
                </div>
              </div>
            ))}

            <div className="rounded-lg bg-white/90 p-2.5">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-slate-600">Hook clarity</span>
                <span className="font-bold text-blue-800">
                  {(audit.hookScore + 1).toFixed(1)} / 5
                </span>
              </div>
              <p className="mt-1 text-[11px] font-medium capitalize text-slate-600">
                Rated &ldquo;{audit.hookLabel}&rdquo;
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Editable Post Composer */}
      <div className="mt-4">
        <div className="flex items-center justify-between">
          <label htmlFor={editorId} className="text-xs font-semibold text-slate-700">
            {activeDraft.label} draft (editable)
          </label>
          <span className={`text-xs font-medium ${xOverLimit ? "text-red-700" : "text-slate-500"}`}>
            {charCount} chars{activeDraft.platform === "x_post" ? " / 280" : ""}
          </span>
        </div>

        <textarea
          id={editorId}
          lang={langShort}
          rows={activeDraft.platform === "linkedin" ? 7 : 4}
          value={activeDraft.text}
          onChange={(e) => onUpdateDraftText(activeDraft.platform, e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900 focus:border-blue-600"
        />

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {preTrapText === null ? (
              <button
                type="button"
                onClick={handleHallucinationTrap}
                disabled={isVerifying}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
              >
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                Test truth guard (inject fake stat)
              </button>
            ) : (
              <button
                type="button"
                onClick={handleUndoTrap}
                disabled={isVerifying}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                Undo fake stat &amp; re-verify
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                Copied to clipboard
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy post text
              </>
            )}
          </button>
        </div>
      </div>

      {/* Source Proof Trace */}
      {activeDraft.claims.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-3.5">
          <button
            type="button"
            onClick={() => setShowProofTrace((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900"
          >
            <Quote className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
            {showProofTrace ? "Hide source proof trace" : "Show source proof trace"} ({activeDraft.claims.length})
          </button>

          {showProofTrace && (
            <ul className="mt-2.5 space-y-2">
              {activeDraft.claims.map((c, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <p className="font-semibold text-slate-900">{c.claim}</p>
                  <p lang={langShort} className="mt-0.5 text-slate-600">
                    Backed by your words: <span className="italic text-slate-800">&ldquo;{c.sourceQuote}&rdquo;</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
