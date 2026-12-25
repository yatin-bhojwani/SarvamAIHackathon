"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Download, Droplets, Flame, Trash2, Volume2, Loader2, Award } from "lucide-react";
import { LANGUAGE_MAP, SUPPORTED_LANGUAGES, type AppLanguageCode } from "@/lib/languages";
import type { DailySankalpState } from "@/lib/types";

interface SankalpShrineProps {
  sankalp: DailySankalpState;
  languageCode: AppLanguageCode;
  onAddWater: () => void;
  onClearAll: () => void;
  onError: (msg: string | null) => void;
}

const DEFAULT_MANTRA = "Small daily effort builds unbreakable strength. Showed up for Vyayam and honest Aahar today!";

export function SankalpShrine({
  sankalp,
  languageCode,
  onAddWater,
  onClearAll,
  onError,
}: SankalpShrineProps) {
  const dialogTitleId = useId();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [posterLang, setPosterLang] = useState<AppLanguageCode>(languageCode);
  const [mantras, setMantras] = useState<Partial<Record<AppLanguageCode, string>>>({
    "en-IN": DEFAULT_MANTRA,
  });
  const [isTranslating, setIsTranslating] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const totalProteinToday = sankalp.meals.reduce((s, m) => s + m.totalProteinGrams, 0);
  const activeMantra = mantras[posterLang] || DEFAULT_MANTRA;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    drawIndianVictoryPoster(ctx, canvas.width, canvas.height, {
      streakDays: sankalp.streakDays,
      workouts: sankalp.workoutsCompleted,
      minutes: sankalp.totalWorkoutMinutes,
      proteinGrams: totalProteinToday,
      proteinTarget: sankalp.proteinTargetGrams,
      waterGlasses: sankalp.waterGlasses,
      langNative: LANGUAGE_MAP[posterLang].nativeName,
      mantra: activeMantra,
    });
  }, [sankalp, totalProteinToday, posterLang, activeMantra]);

  async function pickPosterLanguage(lang: AppLanguageCode) {
    setPosterLang(lang);
    if (mantras[lang]) return;
    setIsTranslating(true);
    onError(null);
    try {
      const res = await fetch("/api/localize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: DEFAULT_MANTRA,
          sourceLanguageCode: "en-IN",
          targetLanguageCode: lang,
          mode: "modern-colloquial",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Translation failed.");
      setMantras((prev) => ({ ...prev, [lang]: data.translatedText }));
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not localize poster line.");
    } finally {
      setIsTranslating(false);
    }
  }

  async function speakPosterMantra() {
    setIsSpeaking(true);
    onError(null);
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: activeMantra, languageCode: posterLang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audio failed.");
      const audio = new Audio(`data:${data.mimeType};base64,${data.audioBase64}`);
      audio.onended = () => setIsSpeaking(false);
      audio.onerror = () => setIsSpeaking(false);
      await audio.play();
    } catch (err) {
      setIsSpeaking(false);
      onError(err instanceof Error ? err.message : "Could not speak poster mantra.");
    }
  }

  function downloadPosterPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `vyayamshala-sankalp-${posterLang}.png`;
    a.click();
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Today's Sankalp Habit Courtyard */}
      <div className="space-y-5 lg:col-span-6">
        <section className="akhada-card rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl tracking-wide text-[#9e2a1b]">
                Daily Sankalp · संकल्प
              </h2>
              <p className="mt-0.5 text-sm text-[#6b4e3d]">
                Stored privately on your own device — zero accounts, 1-click delete anytime.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#122646] px-3 py-1 text-xs font-bold text-[#f5b82e]">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              Day {sankalp.streakDays}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-[#c9922e]/35 bg-white p-3.5 text-center">
              <p className="font-display text-2xl text-[#c83e2b]">{sankalp.workoutsCompleted}</p>
              <p className="mt-0.5 text-xs font-bold text-[#6b4e3d]">Vyayam done</p>
              <p className="text-[11px] text-[#6b4e3d]">{sankalp.totalWorkoutMinutes} min</p>
            </div>

            <div className="rounded-2xl border border-[#c9922e]/35 bg-white p-3.5 text-center">
              <p className="font-display text-2xl text-[#157a54]">{totalProteinToday}g</p>
              <p className="mt-0.5 text-xs font-bold text-[#6b4e3d]">Protein est.</p>
              <p className="text-[11px] text-[#6b4e3d]">Goal {sankalp.proteinTargetGrams}g</p>
            </div>

            <div className="rounded-2xl border border-[#c9922e]/35 bg-white p-3.5 text-center">
              <p className="font-display text-2xl text-[#184e68]">{sankalp.waterGlasses}/8</p>
              <p className="mt-0.5 text-xs font-bold text-[#6b4e3d]">Pani glasses</p>
              <button
                type="button"
                onClick={onAddWater}
                className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#184e68] px-2.5 py-0.5 text-[11px] font-bold text-white hover:bg-[#122646]"
              >
                <Droplets className="h-3 w-3" aria-hidden="true" />
                +1 glass
              </button>
            </div>
          </div>

          {/* Logged Meals List */}
          <div className="mt-5 border-t border-[#c9922e]/25 pt-4">
            <h3 className="text-xs font-bold text-[#6b4e3d]">
              Today&apos;s logged Aahar ({sankalp.meals.length})
            </h3>
            {sankalp.meals.length === 0 ? (
              <p className="mt-2 rounded-2xl border border-dashed border-[#c9922e]/40 p-4 text-center text-xs text-[#6b4e3d]">
                No plates logged yet today. Open the Aahar Thali tab to scan or speak a meal.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {sankalp.meals.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-[#c9922e]/30 bg-white px-3.5 py-2.5 text-xs"
                  >
                    <span className="line-clamp-1 font-semibold text-[#24140d]">{m.inputSummary}</span>
                    <span className="shrink-0 font-bold text-[#157a54]">
                      {m.totalProteinGrams}g P · ~{m.totalCaloriesEst} kcal
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-5 flex justify-end border-t border-[#c9922e]/20 pt-3">
            <button
              type="button"
              onClick={() => dialogRef.current?.showModal()}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9e2a1b] hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete all local data
            </button>
          </div>
        </section>
      </div>

      {/* Right: Illustrated Vintage Indian Victory Poster Exporter */}
      <div className="lg:col-span-6">
        <section className="peacock-panel rounded-3xl p-5 text-white sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display flex items-center gap-2 text-2xl text-[#f5b82e]">
                <Award className="h-6 w-6" aria-hidden="true" />
                Victory Poster · विजय पत्र
              </h3>
              <p className="mt-0.5 text-xs text-amber-100/80">
                Download a colorful Rajasthani-bordered card in any of 11 Indian languages for WhatsApp or Instagram.
              </p>
            </div>
          </div>

          {/* 11-Language Poster Selector */}
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {SUPPORTED_LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => void pickPosterLanguage(l.code)}
                disabled={isTranslating}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                  posterLang === l.code
                    ? "bg-[#f5b82e] text-[#122646]"
                    : "border border-amber-200/25 bg-white/10 text-amber-50 hover:bg-white/20"
                }`}
              >
                {l.nativeName}
              </button>
            ))}
          </div>

          <div className="mt-4 overflow-hidden rounded-2xl border-2 border-[#f5b82e]/60 shadow-lg">
            <canvas
              ref={canvasRef}
              width={1080}
              height={1080}
              className="aspect-square w-full"
              aria-label="Downloadable VyayamShala Indian classical victory poster"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={downloadPosterPng}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#e88d14] to-[#f5b82e] px-4 py-2.5 text-xs font-extrabold text-[#122646] shadow-sm hover:brightness-105"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Save Victory Poster (PNG)
            </button>

            <button
              type="button"
              onClick={speakPosterMantra}
              disabled={isSpeaking || isTranslating}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200/35 bg-white/10 px-4 py-2.5 text-xs font-bold text-amber-50 hover:bg-white/20 disabled:opacity-50"
            >
              {isSpeaking ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
              {isSpeaking ? "Speaking…" : `Hear Guru (${LANGUAGE_MAP[posterLang].nativeName})`}
            </button>
          </div>
        </section>
      </div>

      {/* Native Accessible Delete Confirmation <dialog> (Modern Web Guidance) */}
      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        onClose={() => {
          if (dialogRef.current) dialogRef.current.returnValue = "";
        }}
        className="m-auto w-[min(92vw,26rem)] rounded-3xl border-2 border-[#c9922e] bg-[#fffdf7] p-6 text-[#24140d] shadow-2xl"
      >
        <h1 id={dialogTitleId} className="font-display text-xl text-[#9e2a1b]">
          Clear all local Sankalp data?
        </h1>
        <p className="mt-2 text-sm text-[#6b4e3d]">
          This removes your saved meals, streak, and water log from this browser. Nothing is stored on our servers.
        </p>
        <form method="dialog" className="mt-5 flex justify-end gap-2">
          <button
            value="cancel"
            autoFocus
            className="rounded-xl border border-[#c9922e]/60 bg-white px-4 py-2 text-xs font-bold text-[#24140d] hover:bg-[#faf1e1]"
          >
            Cancel
          </button>
          <button
            value="delete"
            onClick={() => onClearAll()}
            className="rounded-xl bg-[#c83e2b] px-4 py-2 text-xs font-bold text-white hover:bg-[#9e2a1b]"
          >
            Yes, clear all
          </button>
        </form>
      </dialog>
    </div>
  );
}

function drawIndianVictoryPoster(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: {
    streakDays: number;
    workouts: number;
    minutes: number;
    proteinGrams: number;
    proteinTarget: number;
    waterGlasses: number;
    langNative: string;
    mantra: string;
  }
) {
  // Rich Peacock Indigo base
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#184E68");
  bg.addColorStop(0.55, "#122646");
  bg.addColorStop(1, "#0B162C");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Ornamental double temple-brass border
  ctx.strokeStyle = "#F5B82E";
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.strokeStyle = "#C83E2B";
  ctx.lineWidth = 4;
  ctx.strokeRect(54, 54, w - 108, h - 108);

  // Inner scalloped Indian Jharokha sandalwood panel
  ctx.fillStyle = "#FAF1E1";
  ctx.beginPath();
  ctx.moveTo(110, h - 140);
  ctx.lineTo(110, 290);
  ctx.quadraticCurveTo(110, 145, w / 2, 105);
  ctx.quadraticCurveTo(w - 110, 145, w - 110, 290);
  ctx.lineTo(w - 110, h - 140);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#C9922E";
  ctx.lineWidth = 5;
  ctx.stroke();

  // Rising marigold sun crest
  ctx.fillStyle = "#E88D14";
  ctx.beginPath();
  ctx.arc(w / 2, 200, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FAF1E1";
  ctx.font = '700 32px "Noto Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(`D${opts.streakDays}`, w / 2, 212);

  // Brand title
  ctx.fillStyle = "#9E2A1B";
  ctx.font = '700 62px Georgia, "Noto Sans", serif';
  ctx.fillText("VyayamShala", w / 2, 315);

  ctx.fillStyle = "#6B4E3D";
  ctx.font = '600 28px "Plus Jakarta Sans", "Noto Sans", sans-serif';
  ctx.fillText(`व्यायामशाला · ${opts.langNative}`, w / 2, 362);

  // Three brass stat medallions
  const stats = [
    { val: `${opts.workouts}`, sub: `${opts.minutes}m Vyayam`, color: "#C83E2B", x: 270 },
    { val: `${opts.proteinGrams}g`, sub: `Protein / ${opts.proteinTarget}g`, color: "#157A54", x: 540 },
    { val: `${opts.waterGlasses}/8`, sub: "Pani Glasses", color: "#184E68", x: 810 },
  ];
  for (const st of stats) {
    ctx.fillStyle = "#FFFDF7";
    ctx.beginPath();
    ctx.roundRect(st.x - 115, 415, 230, 165, 24);
    ctx.fill();
    ctx.strokeStyle = "#C9922E";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = st.color;
    ctx.font = '800 58px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(st.val, st.x, 495);

    ctx.fillStyle = "#6B4E3D";
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(st.sub, st.x, 545);
  }

  // Localized mantra quote
  ctx.fillStyle = "#24140D";
  ctx.font = '600 36px "Plus Jakarta Sans", "Noto Sans", sans-serif';
  const words = opts.mantra.split(/\s+/);
  const lines: string[] = [];
  let curr = "";
  for (const word of words) {
    const cand = curr ? `${curr} ${word}` : word;
    if (ctx.measureText(cand).width <= 760) {
      curr = cand;
    } else {
      if (curr) lines.push(curr);
      curr = word;
    }
  }
  if (curr) lines.push(curr);
  let y = 675;
  for (const line of lines.slice(0, 4)) {
    ctx.fillText(line, w / 2, y);
    y += 52;
  }

  // Footer stamp
  ctx.fillStyle = "#F5B82E";
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Powered by Sarvam AI · Hit the Gym · #SarvamYearEndHackathon", w / 2, h - 78);
  ctx.textAlign = "left";
}
