"use client";

import { useEffect, useRef, useState } from "react";
import {
  Languages,
  Volume2,
  Download,
  Copy,
  Check,
  Loader2,
  Video,
  Pause,
  Play,
} from "lucide-react";
import { LANGUAGE_MAP, SUPPORTED_LANGUAGES, type AppLanguageCode } from "@/lib/languages";
import type { PrismAudit, WordTimestamp } from "@/lib/types";

interface BroadcastStudioProps {
  sourceText: string;
  sourceLanguageCode: AppLanguageCode;
  audit: PrismAudit;
  localizations: Partial<Record<AppLanguageCode, string>>;
  onLocalizationReady: (lang: AppLanguageCode, text: string) => void;
  onError: (msg: string | null) => void;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text.replace(/\r/g, "").split("\n").filter((p) => p.trim().length > 0);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/);
    let current = "";
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = w;
        if (lines.length >= maxLines) break;
      }
    }
    if (current && lines.length < maxLines) lines.push(current);
    if (lines.length >= maxLines) break;
  }
  return lines.slice(0, maxLines);
}

export function BroadcastStudio({
  sourceText,
  sourceLanguageCode,
  audit,
  localizations,
  onLocalizationReady,
  onError,
}: BroadcastStudioProps) {
  const [targetLang, setTargetLang] = useState<AppLanguageCode>(sourceLanguageCode);
  const [translateMode, setTranslateMode] = useState<"modern-colloquial" | "code-mixed">(
    "modern-colloquial"
  );
  const [isTranslating, setIsTranslating] = useState(false);
  const [copiedLocal, setCopiedLocal] = useState(false);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioMap, setAudioMap] = useState<
    Partial<Record<AppLanguageCode, { base64: string; speaker: string; words: WordTimestamp[]; timingMode: string }>>
  >({});
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeWordIdx, setActiveWordIdx] = useState(-1);
  const [isExportingVideo, setIsExportingVideo] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setTargetLang(sourceLanguageCode);
  }, [sourceLanguageCode]);

  const activeText =
    targetLang === sourceLanguageCode
      ? sourceText
      : localizations[targetLang] || sourceText;

  const activeLangCfg = LANGUAGE_MAP[targetLang];
  const activeAudio = audioMap[targetLang];

  // Re-render the 1080x1080 Pocket Quote Card Canvas whenever text, language, or active word changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    drawBroadcastCard(ctx, canvas.width, canvas.height, {
      text: activeText,
      langNative: activeLangCfg.nativeName,
      langName: activeLangCfg.name,
      groundedPct: audit.unavailable ? null : Math.round(audit.grounded * 100),
      activeWord:
        activeAudio && activeWordIdx >= 0 ? activeAudio.words[activeWordIdx]?.word ?? null : null,
      progress:
        activeAudio && activeAudio.words.length > 0 && activeWordIdx >= 0
          ? (activeWordIdx + 1) / activeAudio.words.length
          : 0,
    });
  }, [activeText, activeLangCfg, audit, activeAudio, activeWordIdx]);

  async function selectLanguage(lang: AppLanguageCode) {
    setTargetLang(lang);
    stopPlayback();

    if (lang === sourceLanguageCode || localizations[lang]) {
      return;
    }

    setIsTranslating(true);
    onError(null);
    try {
      const res = await fetch("/api/localize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sourceText,
          sourceLanguageCode,
          targetLanguageCode: lang,
          mode: translateMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Translation failed.");
      onLocalizationReady(lang, data.translatedText);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not localize post.");
    } finally {
      setIsTranslating(false);
    }
  }

  function stopPlayback() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setActiveWordIdx(-1);
  }

  async function generateVoiceoverAndSync() {
    if (!activeText.trim()) return;
    setIsSpeaking(true);
    onError(null);
    stopPlayback();

    try {
      const speakRes = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: activeText, languageCode: targetLang }),
      });
      const speakData = await speakRes.json();
      if (!speakRes.ok) throw new Error(speakData.error || "Voice generation failed.");

      // Call Saaras v4 word-level timestamps on the synthesized WAV for synced captions
      let words: WordTimestamp[] = [];
      let timingMode = "estimated";
      try {
        const tsRes = await fetch("/api/timestamps", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audioBase64: speakData.audioBase64,
            languageCode: targetLang,
            fallbackText: activeText,
          }),
        });
        if (tsRes.ok) {
          const tsData = await tsRes.json();
          words = tsData.words || [];
          timingMode = tsData.timingMode || "estimated";
        }
      } catch {
        // Non-fatal: still play native Bulbul audio
      }

      const entry = {
        base64: speakData.audioBase64 as string,
        speaker: speakData.speaker as string,
        words,
        timingMode,
      };
      setAudioMap((prev) => ({ ...prev, [targetLang]: entry }));
      playAudioEntry(entry);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not generate voiceover.");
    } finally {
      setIsSpeaking(false);
    }
  }

  function playAudioEntry(entry: { base64: string; words: WordTimestamp[] }) {
    stopPlayback();
    const audio = new Audio(`data:audio/wav;base64,${entry.base64}`);
    audioRef.current = audio;

    audio.ontimeupdate = () => {
      const t = audio.currentTime;
      if (entry.words.length > 0) {
        const idx = entry.words.findIndex((w) => t >= w.start && t <= w.end + 0.12);
        if (idx !== -1) setActiveWordIdx(idx);
      }
    };
    audio.onended = () => {
      setIsPlaying(false);
      setActiveWordIdx(-1);
    };
    audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
  }

  function togglePlayPause() {
    if (!activeAudio) {
      generateVoiceoverAndSync();
      return;
    }
    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else if (audioRef.current && audioRef.current.paused && audioRef.current.currentTime > 0) {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      playAudioEntry(activeAudio);
    }
  }

  function downloadPngCard() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `bolpost-${targetLang}.png`;
    a.click();
  }

  function downloadWavAudio() {
    if (!activeAudio) return;
    const a = document.createElement("a");
    a.href = `data:audio/wav;base64,${activeAudio.base64}`;
    a.download = `bolpost-${targetLang}.wav`;
    a.click();
  }

  async function exportAudiogramWebm() {
    const canvas = canvasRef.current;
    if (!canvas || !activeAudio) return;
    if (typeof MediaRecorder === "undefined" || typeof canvas.captureStream !== "function") {
      onError("Your browser does not support WebM canvas recording. Use Download Quote Card (PNG) + Download WAV instead.");
      return;
    }

    setIsExportingVideo(true);
    onError(null);
    stopPlayback();

    try {
      const audioEl = new Audio(`data:audio/wav;base64,${activeAudio.base64}`);
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaElementSource(audioEl);
      const dest = audioCtx.createMediaStreamDestination();
      source.connect(dest);
      source.connect(audioCtx.destination);

      const canvasStream = canvas.captureStream(24);
      const combined = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ]);

      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : "video/webm";
      const recorder = new MediaRecorder(combined, { mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<void>((resolve) => {
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: "video/webm" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `bolpost-audiogram-${targetLang}.webm`;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 5000);
          audioCtx.close().catch(() => {});
          resolve();
        };
      });

      audioEl.ontimeupdate = () => {
        const t = audioEl.currentTime;
        const idx = activeAudio.words.findIndex((w) => t >= w.start && t <= w.end + 0.12);
        if (idx !== -1) setActiveWordIdx(idx);
      };
      audioEl.onended = () => {
        if (recorder.state !== "inactive") recorder.stop();
        setActiveWordIdx(-1);
      };

      recorder.start();
      await audioEl.play();
      await done;
    } catch {
      onError("Could not export WebM audiogram in this browser. Download the PNG Card and WAV audio instead.");
    } finally {
      setIsExportingVideo(false);
    }
  }

  async function copyLocalized() {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopiedLocal(true);
      window.setTimeout(() => setCopiedLocal(false), 1800);
    } catch {
      onError("Clipboard copy blocked by browser.");
    }
  }

  if (!sourceText.trim()) return null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
            <Languages className="h-5 w-5 text-blue-700" aria-hidden="true" />
            4. 11-language broadcast &amp; share card
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Localize colloquially with Mayura, narrate with Bulbul v4 Flash, and align word captions with Saaras v4.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTranslateMode("modern-colloquial")}
            className={`rounded-md px-2.5 py-1 font-medium ${
              translateMode === "modern-colloquial"
                ? "bg-white text-slate-900 shadow-2xs"
                : "text-slate-600"
            }`}
          >
            Colloquial
          </button>
          <button
            type="button"
            onClick={() => setTranslateMode("code-mixed")}
            className={`rounded-md px-2.5 py-1 font-medium ${
              translateMode === "code-mixed"
                ? "bg-white text-slate-900 shadow-2xs"
                : "text-slate-600"
            }`}
          >
            Code-mixed
          </button>
        </div>
      </div>

      {/* 11-Language Selector Pills */}
      <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Target broadcast language">
        {SUPPORTED_LANGUAGES.map((lang) => {
          const isSelected = lang.code === targetLang;
          const isCached = lang.code === sourceLanguageCode || Boolean(localizations[lang.code]);
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => selectLanguage(lang.code)}
              disabled={isTranslating}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                isSelected
                  ? "bg-blue-700 text-white"
                  : isCached
                    ? "border border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
              }`}
            >
              {lang.nativeName}
            </button>
          );
        })}
      </div>

      {/* Localized Text + Audio/Export Controls */}
      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-800">
                {activeLangCfg.nativeName} ({activeLangCfg.name})
              </span>
              <button
                type="button"
                onClick={copyLocalized}
                className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
              >
                {copiedLocal ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedLocal ? "Copied" : "Copy"}
              </button>
            </div>

            {isTranslating ? (
              <div className="mt-3 flex items-center gap-2 text-sm text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin text-blue-700" aria-hidden="true" />
                Translating into {activeLangCfg.name} with Mayura…
              </div>
            ) : (
              <p
                lang={targetLang.split("-")[0]}
                className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-900"
              >
                {activeText}
              </p>
            )}
          </div>

          {/* Native Voiceover & Export Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={togglePlayPause}
              disabled={isSpeaking || isTranslating}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {isSpeaking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Generating {activeLangCfg.name} voice…
                </>
              ) : isPlaying ? (
                <>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  Pause voiceover
                </>
              ) : activeAudio ? (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  Play voiceover
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  Speak in {activeLangCfg.nativeName} (Bulbul v4)
                </>
              )}
            </button>

            <button
              type="button"
              onClick={downloadPngCard}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Save Quote Card (PNG)
            </button>

            {activeAudio && (
              <>
                <button
                  type="button"
                  onClick={downloadWavAudio}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  WAV Audio
                </button>
                <button
                  type="button"
                  onClick={exportAudiogramWebm}
                  disabled={isExportingVideo}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {isExportingVideo ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Video className="h-4 w-4" aria-hidden="true" />
                  )}
                  {isExportingVideo ? "Recording clip…" : "Export Audiogram (WebM)"}
                </button>
              </>
            )}
          </div>

          {activeAudio && (
            <p className="text-[11px] text-slate-500">
              Voice: <code>{activeAudio.speaker}</code> (Bulbul v4 Flash) · Captions:{" "}
              {activeAudio.timingMode === "saaras_word_timestamps"
                ? `Saaras v4 word timestamps (${activeAudio.words.length} words synced)`
                : "Timed cadence preview"}
            </p>
          )}
        </div>

        {/* Live Pocket Quote Card / Audiogram Preview Canvas */}
        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900 shadow-xs">
            <canvas
              ref={canvasRef}
              width={1080}
              height={1080}
              className="aspect-square w-full"
              aria-label={`Visual quote card preview in ${activeLangCfg.name}`}
            />
          </div>
          <p className="mt-1.5 text-center text-[11px] text-slate-500">
            1080×1080 shareable card · AI voice labeled honestly
          </p>
        </div>
      </div>
    </section>
  );
}

function drawBroadcastCard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: {
    text: string;
    langNative: string;
    langName: string;
    groundedPct: number | null;
    activeWord: string | null;
    progress: number;
  }
) {
  // Clean editorial studio navy-ink backdrop with high contrast
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(0, 0, w, h);

  // Subtle top cobalt accent bar
  ctx.fillStyle = "#1D4ED8";
  ctx.fillRect(0, 0, w, 18);

  // Header brand + language pill
  ctx.fillStyle = "#F8FAFC";
  ctx.font = '700 38px "Plus Jakarta Sans", "Noto Sans", sans-serif';
  ctx.fillText("BolPost", 72, 108);

  ctx.fillStyle = "#1E293B";
  ctx.beginPath();
  ctx.roundRect(w - 340, 62, 268, 58, 29);
  ctx.fill();
  ctx.fillStyle = "#E2E8F0";
  ctx.font = '600 26px "Plus Jakarta Sans", "Noto Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(`${opts.langNative}`, w - 206, 100);
  ctx.textAlign = "left";

  // Main Post Quote Text
  ctx.fillStyle = "#FFFFFF";
  const fontSize = opts.text.length > 360 ? 34 : opts.text.length > 220 ? 40 : 48;
  ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", "Noto Sans", sans-serif`;
  const lines = wrapCanvasText(ctx, opts.text, w - 144, 11);
  const lineHeight = Math.round(fontSize * 1.42);
  let y = 215;
  for (const line of lines) {
    ctx.fillText(line, 72, y);
    y += lineHeight;
  }

  // Synced karaoke caption pill when audio is playing
  if (opts.activeWord) {
    ctx.fillStyle = "#1D4ED8";
    ctx.beginPath();
    ctx.roundRect(72, h - 245, w - 144, 72, 16);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = '700 34px "Plus Jakarta Sans", "Noto Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(opts.activeWord, w / 2, h - 197);
    ctx.textAlign = "left";
  }

  // Waveform progress bar
  const barCount = 36;
  const barAreaW = w - 144;
  const step = barAreaW / barCount;
  for (let i = 0; i < barCount; i++) {
    const frac = i / barCount;
    const active = opts.progress > 0 && frac <= opts.progress;
    const waveH = 14 + Math.round(Math.abs(Math.sin(i * 0.72 + opts.progress * 10)) * 32);
    ctx.fillStyle = active ? "#38BDF8" : "#334155";
    ctx.beginPath();
    ctx.roundRect(72 + i * step, h - 138 - waveH / 2, Math.max(6, step - 8), waveH, 4);
    ctx.fill();
  }

  // Footer: Truth verification badge & honest AI voice disclosure
  ctx.fillStyle = "#94A3B8";
  ctx.font = '500 24px "Plus Jakarta Sans", "Noto Sans", sans-serif';
  const truthLabel =
    opts.groundedPct !== null
      ? `Sarvam Prism Truth Audit: ${opts.groundedPct}% grounded`
      : "Drafted from speaker's own voice";
  ctx.fillText(truthLabel, 72, h - 56);

  ctx.textAlign = "right";
  ctx.fillStyle = "#64748B";
  ctx.fillText("AI narration · Bulbul v4", w - 72, h - 56);
  ctx.textAlign = "left";
}
