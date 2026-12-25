"use client";

import { useId, useRef, useState } from "react";
import { Mic, Square, Volume2, Loader2, CheckCircle2, ArrowRight, Sparkles } from "lucide-react";
import { LANGUAGE_MAP, type AppLanguageCode } from "@/lib/languages";
import type { SourceSegment } from "@/lib/types";

interface FollowUpCardProps {
  segments: SourceSegment[];
  languageCode: AppLanguageCode;
  vocabulary: string[];
  followUpQuestion: string | null;
  followUpAngle: string | null;
  isLoadingFollowUp: boolean;
  isDrafting: boolean;
  onAddFollowUpSegment: (seg: SourceSegment) => void;
  onGenerateDrafts: () => void;
  onError: (msg: string | null) => void;
}

export function FollowUpCard({
  segments,
  languageCode,
  vocabulary,
  followUpQuestion,
  followUpAngle,
  isLoadingFollowUp,
  isDrafting,
  onAddFollowUpSegment,
  onGenerateDrafts,
  onError,
}: FollowUpCardProps) {
  const answerInputId = useId();
  const [showRawDiff, setShowRawDiff] = useState(false);
  const [answerText, setAnswerText] = useState("");
  const [isSpeakingQ, setIsSpeakingQ] = useState(false);
  const [isRecordingAns, setIsRecordingAns] = useState(false);
  const [isTranscribingAns, setIsTranscribingAns] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  if (segments.length === 0) return null;

  const initialSeg = segments[0];
  const answerSeg = segments.find((s) => s.role === "followup_answer");
  const langShort = languageCode.split("-")[0];

  async function speakQuestion() {
    if (!followUpQuestion) return;
    setIsSpeakingQ(true);
    onError(null);
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: followUpQuestion, languageCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not play follow-up audio.");
      const src = `data:${data.mimeType};base64,${data.audioBase64}`;
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(src);
      audioRef.current = audio;
      audio.onended = () => setIsSpeakingQ(false);
      audio.onerror = () => setIsSpeakingQ(false);
      await audio.play();
    } catch (err) {
      setIsSpeakingQ(false);
      onError(err instanceof Error ? err.message : "Could not play voice prompt.");
    }
  }

  async function startAnswerRecording() {
    onError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || "audio/webm" });
        stream.getTracks().forEach((t) => t.stop());
        setIsRecordingAns(false);
        setIsTranscribingAns(true);
        try {
          const fd = new FormData();
          fd.append("file", blob, "followup.webm");
          fd.append("languageCode", languageCode);
          fd.append("vocabulary", JSON.stringify(vocabulary));
          const res = await fetch("/api/capture", { method: "POST", body: fd });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Could not transcribe follow-up.");
          onAddFollowUpSegment({
            id: `ans-${Date.now()}`,
            role: "followup_answer",
            languageCode: data.languageCode || languageCode,
            rawTranscript: data.rawTranscript,
            cleanedText: data.cleanedText,
            corrections: data.corrections || [],
            provider: data.provider || "dictate",
            durationSeconds: data.durationSeconds,
          });
        } catch (err) {
          onError(err instanceof Error ? err.message : "Could not transcribe follow-up answer.");
        } finally {
          setIsTranscribingAns(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start(250);
      setIsRecordingAns(true);
      window.setTimeout(() => {
        if (recorder.state !== "inactive") recorder.stop();
      }, 28000);
    } catch {
      onError("Microphone access was blocked. Type your follow-up answer instead.");
    }
  }

  function stopAnswerRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  function submitTypedAnswer(e: React.FormEvent) {
    e.preventDefault();
    const clean = answerText.trim();
    if (!clean) return;
    onAddFollowUpSegment({
      id: `ans-${Date.now()}`,
      role: "followup_answer",
      languageCode,
      rawTranscript: clean,
      cleanedText: clean,
      corrections: [],
      provider: "typed",
    });
    setAnswerText("");
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold tracking-tight text-slate-900">
          2. Your verified source &amp; quick follow-up
        </h2>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
          {initialSeg.provider === "dictate"
            ? "Cleaned by Sarvam Dictate"
            : initialSeg.provider === "saaras"
              ? "Transcribed by Saaras v4"
              : initialSeg.provider === "sample"
                ? "Sample voice story"
                : "Typed source"}
        </span>
      </div>

      {/* Captured Transcript Box */}
      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p lang={langShort} className="text-sm leading-relaxed text-slate-900">
          {initialSeg.cleanedText}
        </p>

        {initialSeg.corrections.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {initialSeg.corrections.map((c, idx) => (
              <span
                key={idx}
                className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs text-blue-900"
              >
                Dictate fixed: <span className="line-through opacity-65">{c.original}</span> →{" "}
                <strong>{c.corrected}</strong>
              </span>
            ))}
          </div>
        )}

        {initialSeg.rawTranscript !== initialSeg.cleanedText && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setShowRawDiff((v) => !v)}
              className="text-xs font-medium text-slate-600 underline hover:text-slate-900"
            >
              {showRawDiff ? "Hide raw spoken transcript" : "Compare raw vs cleaned speech"}
            </button>
            {showRawDiff && (
              <p lang={langShort} className="mt-1.5 rounded-lg bg-white p-2.5 text-xs text-slate-600">
                <strong className="text-slate-800">Raw:</strong> {initialSeg.rawTranscript}
              </p>
            )}
          </div>
        )}
      </div>

      {/* 1-Question Spoken Follow-Up */}
      <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/50 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-blue-900">
              One quick follow-up to make the post concrete ({LANGUAGE_MAP[languageCode].nativeName})
            </p>
            {followUpAngle && <p className="text-xs text-blue-800/80">{followUpAngle}</p>}
          </div>

          {followUpQuestion && !isLoadingFollowUp && (
            <button
              type="button"
              onClick={speakQuestion}
              disabled={isSpeakingQ}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-white px-2.5 py-1 text-xs font-semibold text-blue-900 hover:bg-blue-50 disabled:opacity-60"
            >
              {isSpeakingQ ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {isSpeakingQ ? "Speaking…" : "Hear question"}
            </button>
          )}
        </div>

        {isLoadingFollowUp ? (
          <div className="mt-2 flex items-center gap-2 text-sm text-blue-900">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Sarvam 105B is finding the sharpest follow-up question…
          </div>
        ) : (
          <p lang={langShort} className="mt-2 text-sm font-medium leading-relaxed text-slate-900">
            {followUpQuestion}
          </p>
        )}

        {answerSeg ? (
          <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Added your follow-up detail
            </div>
            <p lang={langShort} className="mt-1 text-sm text-emerald-950">
              {answerSeg.cleanedText}
            </p>
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {!isRecordingAns ? (
                <button
                  type="button"
                  onClick={startAnswerRecording}
                  disabled={isTranscribingAns || isDrafting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  {isTranscribingAns ? "Transcribing…" : "Answer by voice"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopAnswerRecording}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Stop answer
                </button>
              )}

              <span className="text-xs text-slate-500">or type one quick line:</span>
            </div>

            <form onSubmit={submitTypedAnswer} className="flex gap-2">
              <label htmlFor={answerInputId} className="sr-only">
                Type your answer to the follow-up question
              </label>
              <input
                id={answerInputId}
                type="text"
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Add one real detail (optional)"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
              />
              <button
                type="submit"
                disabled={!answerText.trim()}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-40"
              >
                Add
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Primary CTA: Generate Truth-Verified Drafts */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Every generated line will be audited by Sarvam Prism against your words above.
        </p>
        <button
          type="button"
          onClick={onGenerateDrafts}
          disabled={isDrafting || isRecordingAns || isTranscribingAns}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 disabled:opacity-50"
        >
          {isDrafting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Drafting &amp; auditing with Prism…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {answerSeg ? "Draft verified posts" : "Skip & draft posts"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </section>
  );
}
