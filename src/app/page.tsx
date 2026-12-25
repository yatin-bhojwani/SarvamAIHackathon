"use client";

import { useEffect, useState } from "react";
import { Flame, UtensilsCrossed, Award, AlertCircle, Droplets, ShieldCheck } from "lucide-react";
import { LANGUAGE_MAP, SUPPORTED_LANGUAGES, type AppLanguageCode } from "@/lib/languages";
import {
  addMealToSankalp,
  clearAllSankalpData,
  createEmptySankalp,
  loadSankalpState,
  saveSankalpState,
} from "@/lib/storage";
import type { ActiveTab, BudgetSnapshot, DailySankalpState, GeneratedWorkout, MealAnalysis } from "@/lib/types";
import { SuryaMandala, ToranDivider } from "@/components/IndianOrnament";
import { VyayamStage } from "@/components/VyayamStage";
import { ThaliScanner } from "@/components/ThaliScanner";
import { SankalpShrine } from "@/components/SankalpShrine";

export default function VyayamShalaHome() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("vyayam");
  const [languageCode, setLanguageCode] = useState<AppLanguageCode>("hi-IN");
  const [sankalp, setSankalp] = useState<DailySankalpState>(() => createEmptySankalp());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [budget, setBudget] = useState<BudgetSnapshot | null>(null);

  useEffect(() => {
    setSankalp(loadSankalpState());
    fetch("/api/budget")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.budget) setBudget(d.budget);
      })
      .catch(() => {});
  }, []);

  function handleWorkoutComplete(wk: GeneratedWorkout) {
    setSankalp((prev) => {
      const next: DailySankalpState = {
        ...prev,
        workoutsCompleted: prev.workoutsCompleted + 1,
        totalWorkoutMinutes: prev.totalWorkoutMinutes + wk.totalMinutes,
        lastWorkoutTitle: wk.title,
      };
      saveSankalpState(next);
      return next;
    });
  }

  function handleMealLogged(meal: MealAnalysis) {
    setSankalp((prev) => addMealToSankalp(prev, meal));
  }

  function handleAddWater() {
    setSankalp((prev) => {
      const next = { ...prev, waterGlasses: Math.min(16, prev.waterGlasses + 1) };
      saveSankalpState(next);
      return next;
    });
  }

  const totalProtein = sankalp.meals.reduce((s, m) => s + m.totalProteinGrams, 0);

  return (
    <div className="min-h-dvh">
      <a
        href="#courtyard-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[#c83e2b] focus:px-4 py-2 text-xs font-bold text-white"
      >
        Skip to VyayamShala courtyard
      </a>

      {/* Royal Peacock-Indigo & Temple Brass Hero Pavilion */}
      <header className="relative overflow-hidden bg-gradient-to-br from-[#0e1e38] via-[#143054] to-[#1a4c66] text-[#fffdf7]">
        {/* Decorative rotating Surya mandala on right */}
        <SuryaMandala className="animate-mandala pointer-events-none absolute -right-12 -top-12 h-64 w-64 opacity-70 sm:h-80 sm:w-80" />

        <div className="relative mx-auto max-w-6xl px-4 pb-7 pt-5 sm:px-6 sm:pt-7">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[#f5b82e] bg-gradient-to-br from-[#c83e2b] to-[#9e2a1b] shadow-md">
                <Flame className="h-6 w-6 text-[#f5b82e]" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-baseline gap-2.5">
                  <h1 className="font-display text-2xl tracking-wide text-[#f5b82e] sm:text-3xl">
                    VyayamShala
                  </h1>
                  <span className="font-serif-accent text-base text-amber-100/90 sm:text-lg">
                    व्यायामशाला
                  </span>
                </div>
                <p className="text-xs text-amber-100/80">
                  Classical Indian Akhada Guru &amp; Thali Nutrition Coach · 11 Indian Languages
                </p>
              </div>
            </div>

            {/* Live Today's Sankalp Strip */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#f5b82e]/50 bg-white/10 px-3 py-1 text-[#f5b82e]">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                {sankalp.workoutsCompleted} Vyayam
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/40 bg-emerald-500/20 px-3 py-1 text-emerald-100">
                <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden="true" />
                {totalProtein}g / {sankalp.proteinTargetGrams}g Protein
              </span>
              <button
                type="button"
                onClick={handleAddWater}
                className="inline-flex items-center gap-1 rounded-full border border-sky-300/40 bg-sky-500/20 px-3 py-1 text-sky-100 hover:bg-sky-500/30"
              >
                <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                {sankalp.waterGlasses}/8 Pani +
              </button>
            </div>
          </div>

          {/* Pavilion Headline + 11-Language Selector */}
          <div className="mt-6 max-w-3xl">
            <h2 className="font-serif-accent text-2xl font-bold leading-snug text-white sm:text-4xl">
              Train like an Akhada. Eat your real Indian thali. Stay consistent in your own language.
            </h2>
            <p className="mt-2 text-sm text-amber-100/85">
              Speak your energy or knee ache for a Prism-safe workout with brass bell rounds, or snap a photo of your
              roti-dal-idli plate for an instant protein check — voiced live by Sarvam AI in{" "}
              <strong className="text-[#f5b82e]">{LANGUAGE_MAP[languageCode].nativeName}</strong>.
            </p>
          </div>

          {/* Vibrant 11-Language Switcher Bar */}
          <div className="mt-5 flex flex-wrap items-center gap-1.5" role="group" aria-label="Choose Guru language">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const selected = lang.code === languageCode;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguageCode(lang.code)}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition-all ${
                    selected
                      ? "bg-[#f5b82e] text-[#122646] shadow-sm ring-2 ring-white/50"
                      : "border border-amber-200/25 bg-white/10 text-amber-50 hover:bg-white/20"
                  }`}
                >
                  {lang.nativeName}
                </button>
              );
            })}
          </div>
        </div>

        {/* Ornamental Scalloped Kumkum & Gold Toran Divider */}
        <ToranDivider />
      </header>

      {/* Main Sandalwood Courtyard Workspace */}
      <main id="courtyard-main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Three Iconic Pillars Navigation */}
        <nav aria-label="VyayamShala rooms" className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" className="inline-flex flex-wrap gap-2 rounded-2xl border border-[#c9922e]/45 bg-[#fffdf7] p-1.5 shadow-xs">
            {[
              { id: "vyayam" as const, label: "Vyayam Akhada", sub: "Live Workout", icon: Flame },
              { id: "aahar" as const, label: "Aahar Thali", sub: "Photo & Voice Food", icon: UtensilsCrossed },
              { id: "sankalp" as const, label: "Sankalp & Poster", sub: "Streak & Share Card", icon: Award },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-left transition-all ${
                    active
                      ? "bg-gradient-to-r from-[#c83e2b] to-[#a82d1d] text-white shadow-sm"
                      : "text-[#24140d] hover:bg-[#faf1e1]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? "text-[#f5b82e]" : "text-[#c83e2b]"}`}
                    aria-hidden="true"
                  />
                  <div>
                    <span className="block text-sm font-bold leading-none">{tab.label}</span>
                    <span className={`mt-0.5 block text-[11px] ${active ? "text-amber-100" : "text-[#6b4e3d]"}`}>
                      {tab.sub}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="hidden items-center gap-1.5 rounded-full border border-[#157a54]/30 bg-emerald-50/90 px-3 py-1.5 text-xs font-bold text-[#157a54] sm:inline-flex">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Sarvam Prism Pain &amp; Nutrition Safety Guard Active
          </div>
        </nav>

        {/* Global Error Banner */}
        {errorMsg && (
          <div
            role="alert"
            className="mb-5 flex items-start justify-between gap-3 rounded-2xl border-2 border-[#c83e2b] bg-red-50 px-4 py-3 text-sm text-[#7f1d1d]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#c83e2b]" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-xs font-bold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Active Room Content */}
        {activeTab === "vyayam" && (
          <VyayamStage
            languageCode={languageCode}
            onWorkoutComplete={handleWorkoutComplete}
            onError={setErrorMsg}
          />
        )}

        {activeTab === "aahar" && (
          <ThaliScanner
            languageCode={languageCode}
            onMealLogged={handleMealLogged}
            onError={setErrorMsg}
          />
        )}

        {activeTab === "sankalp" && (
          <SankalpShrine
            sankalp={sankalp}
            languageCode={languageCode}
            onAddWater={handleAddWater}
            onClearAll={() => setSankalp(clearAllSankalpData())}
            onError={setErrorMsg}
          />
        )}
      </main>

      <footer className="mt-10 border-t border-[#c9922e]/35 bg-[#fffdf7]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-[#6b4e3d] sm:px-6">
          <p>
            <strong className="text-[#9e2a1b]">VyayamShala (व्यायामशाला)</strong> — Built for Sarvam AI Year-End
            Hackathon (Resolution 02 · Hit the Gym) using Dictate, Saaras v4, Gemma 4 Vision, Sarvam 105B, Sarvam
            Prism, Mayura &amp; Bulbul v4 Flash.
          </p>
          <p>
            Privacy-first local storage · Estimates only (not medical advice).
            {budget ? ` Daily cap: ₹${budget.spentTodayInr.toFixed(2)} / ₹${budget.dailyCapInr}` : ""}
          </p>
        </div>
      </footer>
    </div>
  );
}
