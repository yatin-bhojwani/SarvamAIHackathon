"use client";

import { useEffect, useState } from "react";
import { Archive, ShieldCheck, Radio, AlertCircle, RotateCcw } from "lucide-react";
import type { AppLanguageCode } from "@/lib/languages";
import {
  clearAllLocalSessions,
  deleteSessionLocally,
  loadSavedSessions,
  saveSessionLocally,
} from "@/lib/storage";
import type {
  BudgetSnapshot,
  PlatformDraft,
  PlatformId,
  PrismAudit,
  SavedSession,
  SourceSegment,
  TonePreset,
} from "@/lib/types";
import { VoiceRecorder } from "@/components/VoiceRecorder";
import { FollowUpCard } from "@/components/FollowUpCard";
import { DraftWorkspace } from "@/components/DraftWorkspace";
import { BroadcastStudio } from "@/components/BroadcastStudio";
import { DraftHistoryDialog } from "@/components/DraftHistoryDialog";

export default function BolPostStudioPage() {
  const [languageCode, setLanguageCode] = useState<AppLanguageCode>("hi-IN");
  const [vocabulary, setVocabulary] = useState<string[]>(["BolPost", "Sarvam AI"]);
  const [segments, setSegments] = useState<SourceSegment[]>([]);
  const [followUpQuestion, setFollowUpQuestion] = useState<string | null>(null);
  const [followUpAngle, setFollowUpAngle] = useState<string | null>(null);
  const [isLoadingFollowUp, setIsLoadingFollowUp] = useState(false);

  const [tone, setTone] = useState<TonePreset>("builder");
  const [includeHackathonTags, setIncludeHackathonTags] = useState(false);
  const [isDrafting, setIsDrafting] = useState(false);
  const [drafts, setDrafts] = useState<PlatformDraft[]>([]);
  const [activePlatform, setActivePlatform] = useState<PlatformId>("x_post");
  const [localizations, setLocalizations] = useState<Partial<Record<AppLanguageCode, string>>>({});

  const [sessionId, setSessionId] = useState<string>(() => `sess-${Date.now()}`);
  const [savedSessions, setSavedSessions] = useState<SavedSession[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [budget, setBudget] = useState<BudgetSnapshot | null>(null);

  useEffect(() => {
    setSavedSessions(loadSavedSessions());
    fetch("/api/budget")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.budget) setBudget(d.budget);
      })
      .catch(() => {});
  }, []);

  const combinedSpokenSource = segments.map((s) => s.cleanedText).join("\n\n").trim();

  async function handleCapturedSegment(segment: SourceSegment, autoFollowUp: boolean) {
    const nextSegments = [segment];
    setSegments(nextSegments);
    setLanguageCode(segment.languageCode);
    setDrafts([]);
    setLocalizations({});
    setFollowUpQuestion(null);
    setFollowUpAngle(null);
    setSessionId(`sess-${Date.now()}`);
    setErrorMsg(null);

    if (!autoFollowUp) return;

    setIsLoadingFollowUp(true);
    try {
      const res = await fetch("/api/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: segment.cleanedText,
          languageCode: segment.languageCode,
          vocabulary,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create follow-up question.");
      setFollowUpQuestion(data.question);
      setFollowUpAngle(data.angle);
      if (data.budget) setBudget(data.budget);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Follow-up prompt failed.");
    } finally {
      setIsLoadingFollowUp(false);
    }
  }

  function handleAddFollowUpSegment(seg: SourceSegment) {
    setSegments((prev) => [...prev.filter((s) => s.role !== "followup_answer"), seg]);
  }

  async function generateDrafts(strictRepair = false, toneOverride?: TonePreset, tagsOverride?: boolean) {
    if (!combinedSpokenSource) return;
    setIsDrafting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spokenSource: combinedSpokenSource,
          languageCode,
          vocabulary,
          tone: toneOverride ?? tone,
          includeHackathonTags: tagsOverride ?? includeHackathonTags,
          strictRepair,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not draft posts.");

      const nextDrafts: PlatformDraft[] = data.drafts || [];
      setDrafts(nextDrafts);
      setLocalizations({});
      if (data.budget) setBudget(data.budget);

      // Persist cleanly to local browser vault only
      const saved: SavedSession = {
        id: sessionId,
        createdAt: new Date().toISOString(),
        primaryLanguage: languageCode,
        vocabulary,
        segments,
        followUpQuestion: followUpQuestion || undefined,
        drafts: nextDrafts,
        localizations: {},
      };
      setSavedSessions(saveSessionLocally(saved));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not generate drafts.");
    } finally {
      setIsDrafting(false);
    }
  }

  function handleUpdateDraftText(platform: PlatformId, text: string) {
    setDrafts((prev) => prev.map((d) => (d.platform === platform ? { ...d, text } : d)));
    if (platform === activePlatform) {
      setLocalizations({});
    }
  }

  function handleUpdateDraftAudit(platform: PlatformId, audit: PrismAudit) {
    setDrafts((prev) => prev.map((d) => (d.platform === platform ? { ...d, audit } : d)));
  }

  function handleResetSession() {
    setSegments([]);
    setFollowUpQuestion(null);
    setFollowUpAngle(null);
    setDrafts([]);
    setLocalizations({});
    setErrorMsg(null);
    setSessionId(`sess-${Date.now()}`);
  }

  function handleLoadSavedSession(sess: SavedSession) {
    setSessionId(sess.id);
    setLanguageCode(sess.primaryLanguage);
    setVocabulary(sess.vocabulary);
    setSegments(sess.segments);
    setFollowUpQuestion(sess.followUpQuestion ?? null);
    setDrafts(sess.drafts);
    setLocalizations(sess.localizations || {});
    setActivePlatform(sess.drafts[0]?.platform ?? "x_post");
    setErrorMsg(null);
  }

  const activeDraft = drafts.find((d) => d.platform === activePlatform) ?? drafts[0];

  return (
    <div className="min-h-dvh bg-[#f4f6f9] text-slate-900">
      <a
        href="#studio-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-blue-700 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to studio
      </a>

      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-white">
              <Radio className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                  BolPost
                </h1>
                <span className="hidden rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 sm:inline-block">
                  11 Indian languages
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Speak once. Publish honest, Prism-verified posts.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {segments.length > 0 && (
              <button
                type="button"
                onClick={handleResetSession}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                New note
              </button>
            )}

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              Saved ({savedSessions.length})
            </button>
          </div>
        </div>
      </header>

      <main id="studio-main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Crisp Hero Intro */}
        <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Say what you actually did. Leave with posts you can stand behind.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Talk for 20 seconds in Hindi, Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia,
              or English. BolPost cleans your voice note, asks one sharp follow-up, audits every claim with Sarvam Prism
              so zero facts are invented, and exports native-language voiceovers and quote cards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-900">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Zero invented facts
            </span>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 font-medium">
              6 Sarvam AI APIs
            </span>
          </div>
        </div>

        {/* Global Error Banner */}
        {errorMsg && (
          <div
            role="alert"
            className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-xs font-semibold text-red-800 underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Two-Column Studio Desk on Desktop, Single Flow on Mobile */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Capture & Interview Rail */}
          <div className="space-y-6 lg:col-span-5">
            <VoiceRecorder
              languageCode={languageCode}
              onLanguageChange={setLanguageCode}
              vocabulary={vocabulary}
              onVocabularyChange={setVocabulary}
              isBusy={isLoadingFollowUp || isDrafting}
              onCapturedSegment={handleCapturedSegment}
              onError={setErrorMsg}
            />

            <FollowUpCard
              segments={segments}
              languageCode={languageCode}
              vocabulary={vocabulary}
              followUpQuestion={followUpQuestion}
              followUpAngle={followUpAngle}
              isLoadingFollowUp={isLoadingFollowUp}
              isDrafting={isDrafting}
              onAddFollowUpSegment={handleAddFollowUpSegment}
              onGenerateDrafts={() => generateDrafts(false)}
              onError={setErrorMsg}
            />
          </div>

          {/* Right Column: Prism Proofroom & 11-Language Broadcast Studio */}
          <div className="space-y-6 lg:col-span-7">
            <DraftWorkspace
              spokenSource={combinedSpokenSource}
              languageCode={languageCode}
              drafts={drafts}
              activePlatform={activePlatform}
              tone={tone}
              includeHackathonTags={includeHackathonTags}
              isRegenerating={isDrafting}
              onSelectPlatform={(p) => {
                setActivePlatform(p);
                setLocalizations({});
              }}
              onToneChange={(t) => {
                setTone(t);
                if (drafts.length > 0) generateDrafts(false, t, includeHackathonTags);
              }}
              onToggleHackathonTags={(v) => {
                setIncludeHackathonTags(v);
                if (drafts.length > 0) generateDrafts(false, tone, v);
              }}
              onUpdateDraftText={handleUpdateDraftText}
              onUpdateDraftAudit={handleUpdateDraftAudit}
              onRegenerate={(strict) => generateDrafts(strict)}
              onError={setErrorMsg}
            />

            {activeDraft && (
              <BroadcastStudio
                sourceText={activeDraft.text}
                sourceLanguageCode={languageCode}
                audit={activeDraft.audit}
                localizations={localizations}
                onLocalizationReady={(lang, txt) =>
                  setLocalizations((prev) => ({ ...prev, [lang]: txt }))
                }
                onError={setErrorMsg}
              />
            )}
          </div>
        </div>
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <p>
            Built for the Sarvam AI Year-End Hackathon (Post More Online) using Dictate, Saaras v4, Sarvam 105B,
            Sarvam Prism, Mayura, and Bulbul v4 Flash.
          </p>
          <p>
            Privacy-first: drafts live only in your browser.
            {budget ? ` Server daily safety cap: ₹${budget.spentTodayInr.toFixed(2)} / ₹${budget.dailyCapInr}` : ""}
          </p>
        </div>
      </footer>

      <DraftHistoryDialog
        open={historyOpen}
        sessions={savedSessions}
        onClose={() => setHistoryOpen(false)}
        onSelectSession={handleLoadSavedSession}
        onDeleteSession={(id) => setSavedSessions(deleteSessionLocally(id))}
        onClearAll={() => {
          clearAllLocalSessions();
          setSavedSessions([]);
        }}
      />
    </div>
  );
}
