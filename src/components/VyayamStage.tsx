"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Mic,
  Square,
  Play,
  Pause,
  SkipForward,
  Volume2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Flame,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { LANGUAGE_MAP, type AppLanguageCode } from "@/lib/languages";
import { INDIAN_FITNESS_VOCABULARY, WORKOUT_PRESETS } from "@/lib/vyayam-data";
import { playBrassBell } from "@/lib/bell";
import { VyayamCourtyardScene } from "@/components/IndianOrnament";
import type { GeneratedWorkout } from "@/lib/types";

interface VyayamStageProps {
  languageCode: AppLanguageCode;
  onWorkoutComplete: (workout: GeneratedWorkout) => void;
  onError: (msg: string | null) => void;
}

export function VyayamStage({ languageCode, onWorkoutComplete, onError }: VyayamStageProps) {
  const promptId = useId();
  const [promptInput, setPromptInput] = useState("");
  const [minutes, setMinutes] = useState(5);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isCrafting, setIsCrafting] = useState(false);

  const [workout, setWorkout] = useState<GeneratedWorkout | null>(null);
  const [moveIdx, setMoveIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(35);
  const [isRunning, setIsRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoVoiceCoach, setAutoVoiceCoach] = useState(true);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const currentMove = workout?.moves[moveIdx] ?? null;

  // Countdown tick with brass temple bell transition
  useEffect(() => {
    if (!isRunning || !workout || !currentMove) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        // Advance to next move or complete!
        if (moveIdx + 1 < workout.moves.length) {
          const nextIdx = moveIdx + 1;
          const nextMove = workout.moves[nextIdx];
          playBrassBell("round");
          setMoveIdx(nextIdx);
          if (autoVoiceCoach) {
            void speakGuruLine(`${nextMove.name}. ${nextMove.cue}`, workout.languageCode);
          }
          return nextMove.durationSec;
        } else {
          playBrassBell("complete");
          setIsRunning(false);
          setCompleted(true);
          onWorkoutComplete(workout);
          if (autoVoiceCoach) {
            void speakGuruLine(workout.guruOutro, workout.languageCode);
          }
          return 0;
        }
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, workout, moveIdx, currentMove, autoVoiceCoach]);

  async function speakGuruLine(text: string, lang: AppLanguageCode) {
    if (!text.trim()) return;
    setIsSpeaking(true);
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, languageCode: lang }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (audioRef.current) audioRef.current.pause();
      const audio = new Audio(`data:${data.mimeType};base64,${data.audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setIsSpeaking(false);
      audio.onerror = () => setIsSpeaking(false);
      await audio.play();
    } catch {
      setIsSpeaking(false);
    }
  }

  async function craftWorkout(customPrompt?: string, customLang?: AppLanguageCode, customMins?: number) {
    const finalPrompt = (customPrompt ?? promptInput).trim();
    if (!finalPrompt) return;
    setIsCrafting(true);
    setIsRunning(false);
    setCompleted(false);
    onError(null);

    try {
      const lang = customLang ?? languageCode;
      const res = await fetch("/api/workout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: finalPrompt,
          languageCode: lang,
          minutes: customMins ?? minutes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create workout.");
      const wk: GeneratedWorkout = data.workout;
      setWorkout(wk);
      setMoveIdx(0);
      setSecondsLeft(wk.moves[0]?.durationSec ?? 35);
      playBrassBell("round");
      if (autoVoiceCoach) {
        void speakGuruLine(wk.guruIntro, wk.languageCode);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not generate workout.");
    } finally {
      setIsCrafting(false);
    }
  }

  async function startVoicePrompt() {
    onError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      onError("Microphone unavailable in this browser. Pick a preset or type your energy below.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || "audio/webm" });
        stream.getTracks().forEach((t) => t.stop());
        setIsRecording(false);
        setIsTranscribing(true);
        try {
          const fd = new FormData();
          fd.append("file", blob, "vyayam-prompt.webm");
          fd.append("languageCode", languageCode);
          fd.append("vocabulary", JSON.stringify(INDIAN_FITNESS_VOCABULARY));
          const res = await fetch("/api/capture", { method: "POST", body: fd });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Transcription failed.");
          setPromptInput(data.cleanedText);
          await craftWorkout(data.cleanedText, data.languageCode || languageCode, minutes);
        } catch (err) {
          onError(err instanceof Error ? err.message : "Could not transcribe your voice note.");
        } finally {
          setIsTranscribing(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      window.setTimeout(() => {
        if (recorder.state !== "inactive") recorder.stop();
      }, 25000);
    } catch {
      onError("Microphone permission denied. Type your mood or tap a preset card below.");
    }
  }

  function stopVoicePrompt() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  function handleNextMove() {
    if (!workout) return;
    if (moveIdx + 1 < workout.moves.length) {
      const next = moveIdx + 1;
      setMoveIdx(next);
      setSecondsLeft(workout.moves[next].durationSec);
      playBrassBell("round");
      if (autoVoiceCoach) {
        void speakGuruLine(`${workout.moves[next].name}. ${workout.moves[next].cue}`, workout.languageCode);
      }
    } else {
      playBrassBell("complete");
      setIsRunning(false);
      setCompleted(true);
      onWorkoutComplete(workout);
    }
  }

  const langInfo = LANGUAGE_MAP[languageCode];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Ask the Akhada Guru + Quick Presets */}
      <div className="space-y-5 lg:col-span-5">
        <section className="akhada-card rounded-3xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl tracking-wide text-[#9e2a1b]">
                Akhada Guru · व्यायाम
              </h2>
              <p className="mt-1 text-sm text-[#6b4e3d]">
                Tell the Guru your energy, time, or any ache in{" "}
                <strong className="text-[#24140d]">{langInfo.nativeName}</strong> — Sarvam Prism checks
                for pain and adapts every move safely.
              </p>
            </div>
          </div>

          {/* Voice Button + Text Input */}
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#c9922e]/40 bg-[#faf1e1] p-3.5">
            {!isRecording ? (
              <button
                type="button"
                onClick={startVoicePrompt}
                disabled={isTranscribing || isCrafting}
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#c83e2b] to-[#9e2a1b] text-white shadow-md ring-2 ring-[#f5b82e] transition-transform hover:scale-105 disabled:opacity-50"
                aria-label="Speak your workout goal or pain to the Guru"
              >
                <Mic className="h-6 w-6" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={stopVoicePrompt}
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#122646] text-[#f5b82e] shadow-md ring-4 ring-[#c83e2b]/50"
                aria-label="Stop recording"
              >
                <Square className="h-5 w-5 fill-current" aria-hidden="true" />
              </button>
            )}

            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#24140d]" aria-live="polite">
                {isRecording
                  ? "Listening… speak naturally (stop when done)"
                  : isTranscribing
                    ? "Cleaning speech with Sarvam Dictate…"
                    : "Tap mic & talk to your Guru"}
              </p>
              <p className="mt-0.5 text-xs text-[#6b4e3d]">
                Try: &ldquo;5 min hostel workout&rdquo; or &ldquo;knee hurts, gentle stretch only&rdquo;
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void craftWorkout();
            }}
            className="mt-4 space-y-3"
          >
            <label htmlFor={promptId} className="block text-xs font-bold text-[#6b4e3d]">
              Or type your mood, excuse, or pain
            </label>
            <textarea
              id={promptId}
              rows={2}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="e.g. Aaj neend aa rahi hai, 5 minute ka classic Dand-Baithak kara do..."
              className="w-full rounded-xl border border-[#c9922e]/50 bg-white px-3.5 py-2.5 text-sm text-[#24140d] placeholder:text-[#6b4e3d]/60 focus:border-[#c83e2b]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 rounded-xl border border-[#c9922e]/40 bg-[#faf1e1] p-1 text-xs font-semibold">
                {[5, 10, 15].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMinutes(m)}
                    className={`rounded-lg px-2.5 py-1 transition-colors ${
                      minutes === m ? "bg-[#122646] text-[#f5b82e]" : "text-[#6b4e3d] hover:text-[#24140d]"
                    }`}
                  >
                    {m} min
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={isCrafting || !promptInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#c83e2b] to-[#b23020] px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
              >
                {isCrafting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Crafting…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-[#f5b82e]" aria-hidden="true" />
                    Craft Vyayam
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Instant 1-Tap Indian Classical Presets */}
          <div className="mt-5 border-t border-[#c9922e]/25 pt-4">
            <p className="text-xs font-bold text-[#6b4e3d]">
              Instant 1-tap sessions (live Sarvam Prism + 105B + Bulbul v4):
            </p>
            <div className="mt-2.5 space-y-2">
              {WORKOUT_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={isCrafting}
                  onClick={() => {
                    setPromptInput(p.prompt);
                    setMinutes(p.minutes);
                    void craftWorkout(p.prompt, languageCode, p.minutes);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#c9922e]/35 bg-white px-3.5 py-2.5 text-left transition-all hover:border-[#c83e2b] hover:bg-[#fff9ed] disabled:opacity-50"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#24140d]">{p.title}</span>
                      <span className="rounded-md bg-[#faf1e1] px-1.5 py-0.5 text-[11px] font-semibold text-[#9e2a1b]">
                        {p.sanskrit}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#6b4e3d]">{p.subtitle}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#122646] px-2.5 py-1 text-xs font-bold text-[#f5b82e]">
                    {p.minutes}m
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Right: Royal Peacock-Indigo Live Courtyard Stage */}
      <div className="lg:col-span-7">
        <section className="peacock-panel relative overflow-hidden rounded-3xl p-5 text-[#fffdf7] sm:p-7">
          {!workout ? (
            <div className="flex flex-col items-center py-6 text-center">
              <VyayamCourtyardScene motion="surya" isRunning={false} progressPct={0.72} secondsLeft={35} />
              <h3 className="font-display mt-6 text-2xl tracking-wide text-[#f5b82e]">
                Step Into Your VyayamShala
              </h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-amber-50/85">
                Pick a preset or speak your mood on the left. Your Guru speaks every move aloud in{" "}
                <strong className="text-[#f5b82e]">{langInfo.nativeName}</strong> with brass temple bell
                chimes — and Sarvam Prism automatically swaps out squats or jumps if you mention knee or back pain.
              </p>
            </div>
          ) : (
            <div>
              {/* Header + Prism Safety Badge */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 lang={workout.languageCode.split("-")[0]} className="font-display text-2xl text-[#f5b82e]">
                    {workout.title}
                  </h3>
                  <p lang={workout.languageCode.split("-")[0]} className="mt-1 text-sm text-amber-50/90">
                    {workout.guruIntro}
                  </p>
                </div>

                <label className="inline-flex items-center gap-1.5 rounded-full border border-[#f5b82e]/40 bg-white/10 px-3 py-1 text-xs font-semibold text-amber-100">
                  <input
                    type="checkbox"
                    checked={autoVoiceCoach}
                    onChange={(e) => setAutoVoiceCoach(e.target.checked)}
                    className="accent-[#f5b82e]"
                  />
                  Voice Guru ({langInfo.nativeName})
                </label>
              </div>

              {/* Sarvam Prism Real-Time Pain & Readiness Guard */}
              <div
                className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
                  workout.adaptedForPain
                    ? "border-amber-300 bg-amber-500/20 text-amber-100"
                    : "border-emerald-400/40 bg-emerald-500/15 text-emerald-100"
                }`}
              >
                <div className="flex items-center gap-2">
                  {workout.adaptedForPain ? (
                    <ShieldAlert className="h-4 w-4 shrink-0 text-[#f5b82e]" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                  )}
                  <span>
                    {workout.adaptedForPain
                      ? `Sarvam Prism Pain Guard (${Math.round(workout.audit.injuryProb * 100)}%): High-impact squats & jumps removed.`
                      : `Sarvam Prism Safety Clear · Readiness ${(workout.audit.energyScore + 1).toFixed(1)}/5 (${workout.audit.energyLabel})`}
                  </span>
                </div>
                <span className="font-semibold text-[#f5b82e]">
                  Round {moveIdx + 1} / {workout.moves.length}
                </span>
              </div>

              {/* Centerpiece Animated Courtyard Scene */}
              {currentMove && (
                <div className="mt-6 grid grid-cols-1 items-center gap-6 md:grid-cols-12">
                  <div className="md:col-span-6">
                    <VyayamCourtyardScene
                      motion={currentMove.motion}
                      isRunning={isRunning}
                      progressPct={secondsLeft / Math.max(1, currentMove.durationSec)}
                      secondsLeft={secondsLeft}
                    />
                  </div>

                  <div className="space-y-3 md:col-span-6">
                    <span className="inline-block rounded-full border border-[#f5b82e]/50 bg-[#c83e2b]/30 px-3 py-0.5 text-xs font-bold text-[#f5b82e]">
                      {currentMove.sanskritName} · {currentMove.repsHint}
                    </span>
                    <h4 lang={workout.languageCode.split("-")[0]} className="font-serif-accent text-2xl font-bold text-white">
                      {currentMove.name}
                    </h4>
                    <p lang={workout.languageCode.split("-")[0]} className="text-sm leading-relaxed text-amber-50/90">
                      {currentMove.cue}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isRunning) {
                            playBrassBell("round");
                            if (autoVoiceCoach) {
                              void speakGuruLine(`${currentMove.name}. ${currentMove.cue}`, workout.languageCode);
                            }
                          }
                          setIsRunning((r) => !r);
                        }}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#e88d14] to-[#f5b82e] px-5 py-2.5 text-sm font-extrabold text-[#122646] shadow-md hover:brightness-105"
                      >
                        {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                        {isRunning ? "Pause" : "Begin Round"}
                      </button>

                      <button
                        type="button"
                        onClick={handleNextMove}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200/35 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/20"
                      >
                        <SkipForward className="h-4 w-4" aria-hidden="true" />
                        Next
                      </button>

                      <button
                        type="button"
                        onClick={() => void speakGuruLine(`${currentMove.name}. ${currentMove.cue}`, workout.languageCode)}
                        disabled={isSpeaking}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200/35 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-amber-100 hover:bg-white/20 disabled:opacity-50"
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                        {isSpeaking ? "Speaking…" : "Hear Guru"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {completed && (
                <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[#f5b82e] bg-[#157a54]/30 px-4 py-3 text-sm text-white">
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-[#f5b82e]" aria-hidden="true" />
                  <div>
                    <p className="font-bold text-[#f5b82e]">Vyayam Complete! Added to today&apos;s Sankalp.</p>
                    <p lang={workout.languageCode.split("-")[0]} className="text-xs text-amber-50/90">
                      {workout.guruOutro}
                    </p>
                  </div>
                </div>
              )}

              {/* Circuit Sequence Strip */}
              <div className="mt-6 grid grid-cols-2 gap-2 border-t border-white/15 pt-4 sm:grid-cols-5">
                {workout.moves.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMoveIdx(idx);
                      setSecondsLeft(m.durationSec);
                      setIsRunning(false);
                    }}
                    className={`rounded-xl border px-2.5 py-2 text-left text-xs transition-colors ${
                      idx === moveIdx
                        ? "border-[#f5b82e] bg-[#f5b82e]/20 text-white"
                        : "border-white/15 bg-white/5 text-amber-100/75 hover:bg-white/10"
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-[#f5b82e]">
                      <span>{idx + 1}</span>
                      <span>{m.durationSec}s</span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 font-semibold">{m.name}</p>
                  </button>
                ))}
              </div>

              <p className="mt-3 flex items-center gap-1.5 text-[11px] text-amber-100/70">
                <Flame className="h-3.5 w-3.5 shrink-0 text-[#f5b82e]" aria-hidden="true" />
                {workout.safetyNote}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
