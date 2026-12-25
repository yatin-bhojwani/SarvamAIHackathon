"use client";

import { useId, useRef, useState } from "react";
import {
  Camera,
  Mic,
  Square,
  Sparkles,
  Volume2,
  ShieldCheck,
  Loader2,
  UtensilsCrossed,
  Languages,
  PlusCircle,
} from "lucide-react";
import { LANGUAGE_MAP, SUPPORTED_LANGUAGES, type AppLanguageCode } from "@/lib/languages";
import { INDIAN_FITNESS_VOCABULARY, SAMPLE_MEAL_PRESETS } from "@/lib/vyayam-data";
import { BrassThaliVisual } from "@/components/IndianOrnament";
import type { MealAnalysis } from "@/lib/types";

interface ThaliScannerProps {
  languageCode: AppLanguageCode;
  onMealLogged: (meal: MealAnalysis) => void;
  onError: (msg: string | null) => void;
}

function resizeImageToJpegDataUri(file: File, maxDim = 960): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable."));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ThaliScanner({ languageCode, onMealLogged, onError }: ThaliScannerProps) {
  const inputId = useId();
  const fileInputId = useId();

  const [mealText, setMealText] = useState("");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [analysis, setAnalysis] = useState<MealAnalysis | null>(null);
  const [displayLang, setDisplayLang] = useState<AppLanguageCode>(languageCode);
  const [translatedVerdict, setTranslatedVerdict] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  async function analyzeMeal(opts?: {
    text?: string;
    imageDataUri?: string;
    lang?: AppLanguageCode;
    mode?: "voice" | "photo" | "preset" | "typed";
  }) {
    const text = (opts?.text ?? mealText).trim();
    const img = opts?.imageDataUri ?? photoPreview ?? "";
    if (!text && !img) return;

    setIsAnalyzing(true);
    setTranslatedVerdict(null);
    onError(null);
    const lang = opts?.lang ?? languageCode;

    try {
      const res = await fetch("/api/meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mealText: text,
          imageDataUri: img || undefined,
          languageCode: lang,
          sourceMode: opts?.mode ?? (img ? "photo" : "typed"),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Meal analysis failed.");
      const meal: MealAnalysis = data.analysis;
      setAnalysis(meal);
      setDisplayLang(meal.languageCode);
      onMealLogged(meal);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not analyze your thali.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    onError(null);
    try {
      const dataUri = await resizeImageToJpegDataUri(file);
      setPhotoPreview(dataUri);
      await analyzeMeal({ imageDataUri: dataUri, text: mealText, mode: "photo" });
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not load photo.");
    } finally {
      e.target.value = "";
    }
  }

  async function startVoiceMeal() {
    onError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      onError("Microphone unavailable. Upload a plate photo or tap a preset thali below.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || "audio/webm" });
        stream.getTracks().forEach((t) => t.stop());
        setIsRecording(false);
        setIsTranscribing(true);
        try {
          const fd = new FormData();
          fd.append("file", blob, "meal-note.webm");
          fd.append("languageCode", languageCode);
          fd.append("vocabulary", JSON.stringify(INDIAN_FITNESS_VOCABULARY));
          const res = await fetch("/api/capture", { method: "POST", body: fd });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Could not transcribe meal.");
          setMealText(data.cleanedText);
          await analyzeMeal({
            text: data.cleanedText,
            lang: data.languageCode || languageCode,
            mode: "voice",
          });
        } catch (err) {
          onError(err instanceof Error ? err.message : "Could not transcribe meal.");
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
      onError("Mic permission blocked. Type your meal or upload a thali photo instead.");
    }
  }

  function stopVoiceMeal() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  async function translateVerdict(target: AppLanguageCode) {
    if (!analysis) return;
    setDisplayLang(target);
    if (target === analysis.languageCode) {
      setTranslatedVerdict(null);
      return;
    }
    setIsTranslating(true);
    onError(null);
    try {
      const combined = `${analysis.guruVerdict} ${analysis.indianProteinSwap}`;
      const res = await fetch("/api/localize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: combined,
          sourceLanguageCode: analysis.languageCode,
          targetLanguageCode: target,
          mode: "modern-colloquial",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Translation failed.");
      setTranslatedVerdict(data.translatedText);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not translate Guru's verdict.");
    } finally {
      setIsTranslating(false);
    }
  }

  async function speakVerdict() {
    if (!analysis) return;
    const text = translatedVerdict || `${analysis.guruVerdict} ${analysis.indianProteinSwap}`;
    setIsSpeaking(true);
    onError(null);
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, languageCode: displayLang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audio failed.");
      if (audioRef.current) audioRef.current.pause();
      const audio = new Audio(`data:${data.mimeType};base64,${data.audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setIsSpeaking(false);
      audio.onerror = () => setIsSpeaking(false);
      await audio.play();
    } catch (err) {
      setIsSpeaking(false);
      onError(err instanceof Error ? err.message : "Could not play voice verdict.");
    }
  }

  const langInfo = LANGUAGE_MAP[languageCode];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Snap Photo / Speak Meal / Presets */}
      <div className="space-y-5 lg:col-span-5">
        <section className="akhada-card rounded-3xl p-5 sm:p-6">
          <h2 className="font-display text-2xl tracking-wide text-[#9e2a1b]">
            Aahar Thali · आहार गुरु
          </h2>
          <p className="mt-1 text-sm text-[#6b4e3d]">
            No weighing scales. Snap your hostel/home thali photo (Sarvam Vision) or say what you ate in{" "}
            <strong className="text-[#24140d]">{langInfo.nativeName}</strong> for an honest protein check &amp;
            ₹20 Indian upgrade.
          </p>

          {/* Dual Action: Voice + Camera Photo */}
          <div className="mt-4 grid grid-cols-2 gap-3">
            {!isRecording ? (
              <button
                type="button"
                onClick={startVoiceMeal}
                disabled={isTranscribing || isAnalyzing}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-br from-[#c83e2b] to-[#9e2a1b] px-4 py-4 text-center text-white shadow-sm ring-1 ring-[#f5b82e]/60 hover:brightness-110 disabled:opacity-50"
              >
                <Mic className="h-6 w-6 text-[#f5b82e]" aria-hidden="true" />
                <span className="text-xs font-bold">
                  {isTranscribing ? "Transcribing…" : "Speak your meal"}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopVoiceMeal}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#122646] px-4 py-4 text-center text-[#f5b82e] ring-4 ring-[#c83e2b]/50"
              >
                <Square className="h-6 w-6 fill-current" aria-hidden="true" />
                <span className="text-xs font-bold">Stop recording</span>
              </button>
            )}

            <label
              htmlFor={fileInputId}
              className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#c9922e] bg-[#faf1e1] px-4 py-4 text-center text-[#24140d] transition-colors hover:bg-[#f4e6cc]"
            >
              <Camera className="h-6 w-6 text-[#184e68]" aria-hidden="true" />
              <span className="text-xs font-bold">Snap / Upload Thali</span>
              <input
                id={fileInputId}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                capture="environment"
                onChange={handlePhotoPick}
                disabled={isAnalyzing}
                className="sr-only"
              />
            </label>
          </div>

          {photoPreview && (
            <div className="mt-3 overflow-hidden rounded-2xl border border-[#c9922e]/50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoPreview} alt="Uploaded Indian meal preview" className="h-36 w-full object-cover" />
            </div>
          )}

          {/* Type Meal Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void analyzeMeal({ mode: photoPreview ? "photo" : "typed" });
            }}
            className="mt-4 space-y-2.5"
          >
            <label htmlFor={inputId} className="block text-xs font-bold text-[#6b4e3d]">
              Or describe your plate (Hindi, Tamil, Telugu, English…)
            </label>
            <textarea
              id={inputId}
              rows={2}
              value={mealText}
              onChange={(e) => setMealText(e.target.value)}
              placeholder="e.g. 2 paneer paratha, 1 bowl dahi, aur 1 glass chai"
              className="w-full rounded-xl border border-[#c9922e]/50 bg-white px-3.5 py-2.5 text-sm text-[#24140d] placeholder:text-[#6b4e3d]/60 focus:border-[#c83e2b]"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isAnalyzing || (!mealText.trim() && !photoPreview)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#122646] px-4 py-2 text-xs font-bold text-[#f5b82e] shadow-xs hover:bg-[#184e68] disabled:opacity-50"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Scanning Thali…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Analyze Plate
                  </>
                )}
              </button>
            </div>
          </form>

          {/* 3 Instant Indian Thali Presets */}
          <div className="mt-5 border-t border-[#c9922e]/25 pt-4">
            <p className="text-xs font-bold text-[#6b4e3d]">Try a real Indian plate preset:</p>
            <div className="mt-2.5 space-y-2">
              {SAMPLE_MEAL_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => {
                    setPhotoPreview(null);
                    setMealText(preset.spokenText);
                    void analyzeMeal({
                      text: preset.spokenText,
                      imageDataUri: "",
                      lang: languageCode,
                      mode: "preset",
                    });
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#c9922e]/35 bg-white px-3.5 py-2.5 text-left transition-all hover:border-[#c83e2b] hover:bg-[#fff9ed] disabled:opacity-50"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: preset.accentHex }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-bold text-[#24140d]">{preset.title}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#6b4e3d]">{preset.subtitle}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#faf1e1] px-2.5 py-0.5 text-[11px] font-bold text-[#6b4e3d]">
                    {preset.region}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Right: Illustrated Brass Thali Breakdown & Protein Upgrade */}
      <div className="lg:col-span-7">
        <section className="akhada-card rounded-3xl p-5 sm:p-7">
          {!analysis ? (
            <div className="flex flex-col items-center py-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#c9922e] bg-[#faf1e1] text-[#c83e2b]">
                <UtensilsCrossed className="h-8 w-8" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-4 text-2xl text-[#122646]">
                Your Brass Thali Breakdown Awaits
              </h3>
              <p className="mt-2 max-w-md text-sm text-[#6b4e3d]">
                Snap any Indian meal photo, speak in your language, or tap a preset plate on the left. We estimate
                protein &amp; carbs honestly, audit advice safety with Sarvam Prism, and suggest one affordable local
                protein swap.
              </p>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="inline-block rounded-full bg-[#122646] px-3 py-0.5 text-[11px] font-bold text-[#f5b82e]">
                    {analysis.sourceMode === "photo"
                      ? "Scanned with Sarvam Vision (Gemma 4)"
                      : "Analyzed by Sarvam 105B + Prism"}
                  </span>
                  <h3 className="font-serif-accent mt-1.5 text-xl font-bold text-[#24140d]">
                    {analysis.inputSummary}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 rounded-full border border-[#157a54]/30 bg-emerald-50 px-3 py-1 text-xs font-bold text-[#157a54]">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Prism Protein {(analysis.audit.proteinScore + 1).toFixed(1)}/5 ({analysis.audit.proteinLabel})
                </div>
              </div>

              {/* Brass Thali Visual + Dish Breakdown */}
              <div className="mt-5 grid grid-cols-1 items-center gap-6 md:grid-cols-12">
                <div className="md:col-span-5">
                  <BrassThaliVisual
                    proteinGrams={analysis.totalProteinGrams}
                    carbsGrams={analysis.totalCarbsGrams}
                    caloriesEst={analysis.totalCaloriesEst}
                    items={analysis.items}
                  />
                  <p className="mt-1 text-center text-[11px] text-[#6b4e3d]">
                    Approximate estimates — not medical nutrition advice
                  </p>
                </div>

                <div className="space-y-2 md:col-span-7">
                  {analysis.items.length === 0 ? (
                    <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                      No clear dishes detected in that image — try a clearer plate photo or speak what you ate!
                    </p>
                  ) : (
                    analysis.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-[#c9922e]/30 bg-white px-3.5 py-2.5 text-sm"
                      >
                        <div>
                          <p className="font-bold text-[#24140d]">{item.name}</p>
                          <p className="text-xs text-[#6b4e3d]">{item.portion}</p>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-bold">
                          <span className="rounded-lg bg-emerald-50 px-2 py-1 text-[#157a54]">
                            {item.proteinGrams}g P
                          </span>
                          <span className="rounded-lg bg-amber-50 px-2 py-1 text-[#9e5b0a]">
                            {item.carbsGrams}g C
                          </span>
                          <span className="text-[#6b4e3d]">~{item.caloriesEst} kcal</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Guru Verdict + ₹20 Indian Protein Upgrade */}
              <div className="mt-5 rounded-2xl border border-[#157a54]/35 bg-gradient-to-r from-[#ecfdf5] to-[#fffdf7] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#157a54]">
                    <PlusCircle className="h-4 w-4" aria-hidden="true" />
                    GURU&apos;S INDIAN PROTEIN UPGRADE (+~{analysis.swapProteinBoostGrams}g protein)
                  </span>

                  <button
                    type="button"
                    onClick={speakVerdict}
                    disabled={isSpeaking || isTranslating}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#122646] px-3 py-1.5 text-xs font-bold text-[#f5b82e] hover:bg-[#184e68] disabled:opacity-50"
                  >
                    {isSpeaking ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {isSpeaking ? "Speaking…" : `Hear in ${LANGUAGE_MAP[displayLang].nativeName}`}
                  </button>
                </div>

                {isTranslating ? (
                  <p className="mt-2 flex items-center gap-2 text-sm text-[#6b4e3d]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#c83e2b]" aria-hidden="true" />
                    Translating Guru&apos;s verdict with Mayura…
                  </p>
                ) : (
                  <div lang={displayLang.split("-")[0]} className="mt-2 space-y-1.5 text-sm leading-relaxed text-[#24140d]">
                    {translatedVerdict ? (
                      <p>{translatedVerdict}</p>
                    ) : (
                      <>
                        <p>{analysis.guruVerdict}</p>
                        <p className="font-bold text-[#157a54]">{analysis.indianProteinSwap}</p>
                      </>
                    )}
                  </div>
                )}

                {/* 11-Language Quick Translate Bar */}
                <div className="mt-3.5 border-t border-[#157a54]/20 pt-3">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-[#6b4e3d]">
                    <Languages className="h-3.5 w-3.5 text-[#184e68]" aria-hidden="true" />
                    Translate &amp; hear Guru&apos;s advice in any of 11 languages (Mayura + Bulbul v4):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <button
                        key={l.code}
                        type="button"
                        onClick={() => void translateVerdict(l.code)}
                        disabled={isTranslating}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                          displayLang === l.code
                            ? "bg-[#c83e2b] text-white"
                            : "border border-[#c9922e]/40 bg-white text-[#24140d] hover:bg-[#faf1e1]"
                        }`}
                      >
                        {l.nativeName}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
