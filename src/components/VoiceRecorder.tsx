"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Mic, Square, Plus, X, Sparkles, Keyboard, Volume2 } from "lucide-react";
import { SUPPORTED_LANGUAGES, type AppLanguageCode } from "@/lib/languages";
import { SAMPLE_STORIES, type SampleStory } from "@/lib/samples";
import type { SourceSegment } from "@/lib/types";

interface VoiceRecorderProps {
  languageCode: AppLanguageCode;
  onLanguageChange: (code: AppLanguageCode) => void;
  vocabulary: string[];
  onVocabularyChange: (next: string[]) => void;
  isBusy: boolean;
  onCapturedSegment: (segment: SourceSegment, autoFollowUp: boolean) => void;
  onError: (msg: string | null) => void;
}

const MAX_RECORD_SECONDS = 29;

function pickSupportedMime(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "audio/webm", ext: "webm" };
  }
  const candidates = [
    { mimeType: "audio/webm;codecs=opus", ext: "webm" },
    { mimeType: "audio/webm", ext: "webm" },
    { mimeType: "audio/mp4", ext: "m4a" },
    { mimeType: "audio/ogg;codecs=opus", ext: "ogg" },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: "", ext: "webm" };
}

export function VoiceRecorder({
  languageCode,
  onLanguageChange,
  vocabulary,
  onVocabularyChange,
  isBusy,
  onCapturedSegment,
  onError,
}: VoiceRecorderProps) {
  const langSelectId = useId();
  const vocabInputId = useId();
  const textNoteId = useId();

  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [vocabDraft, setVocabDraft] = useState("");
  const [showTypeMode, setShowTypeMode] = useState(false);
  const [typedNote, setTypedNote] = useState("");
  const [micNote, setMicNote] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mimeRef = useRef<{ mimeType: string; ext: string }>({ mimeType: "audio/webm", ext: "webm" });

  useEffect(() => {
    return () => {
      cleanupAudioResources();
    };
  }, []);

  function cleanupAudioResources() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setAudioLevel(0);
  }

  async function startRecording() {
    onError(null);
    setMicNote(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicNote("Microphone recording is unavailable in this browser. Use a sample story or Type mode below.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      // Live volume meter
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      const updateMeter = () => {
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / buf.length);
        setAudioLevel(Math.min(1, rms * 5.5));
        rafRef.current = window.requestAnimationFrame(updateMeter);
      };
      updateMeter();

      const chosen = pickSupportedMime();
      mimeRef.current = chosen;
      const recorder = chosen.mimeType
        ? new MediaRecorder(stream, { mimeType: chosen.mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        const blobType = chosen.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: blobType });
        cleanupAudioResources();
        setIsRecording(false);
        await uploadAudioBlob(blob, chosen.ext);
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setElapsedSec(0);
      setIsRecording(true);

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAt) / 1000);
        setElapsedSec(secs);
        if (secs >= MAX_RECORD_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch (err) {
      cleanupAudioResources();
      setIsRecording(false);
      const message =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow mic access or try a sample story / Type mode below."
          : "Could not access the microphone. Try a sample story or Type mode below.";
      setMicNote(message);
    }
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  async function uploadAudioBlob(blob: Blob, ext: string) {
    if (blob.size < 800) {
      setMicNote("Recording was too short. Speak for at least 2 seconds.");
      return;
    }

    setIsTranscribing(true);
    onError(null);
    try {
      const fd = new FormData();
      fd.append("file", blob, `voice-note.${ext}`);
      fd.append("languageCode", languageCode);
      fd.append("vocabulary", JSON.stringify(vocabulary));
      fd.append("mode", "codemix");

      const res = await fetch("/api/capture", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Transcription failed.");
      }

      const segment: SourceSegment = {
        id: `seg-${Date.now()}`,
        role: "initial",
        languageCode: data.languageCode || languageCode,
        rawTranscript: data.rawTranscript,
        cleanedText: data.cleanedText,
        corrections: data.corrections || [],
        provider: data.provider || "dictate",
        durationSeconds: data.durationSeconds,
      };
      onCapturedSegment(segment, true);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not transcribe voice note.");
    } finally {
      setIsTranscribing(false);
    }
  }

  function addVocabWord() {
    const clean = vocabDraft.trim();
    if (!clean) return;
    if (!vocabulary.includes(clean)) {
      onVocabularyChange([...vocabulary, clean].slice(0, 20));
    }
    setVocabDraft("");
  }

  function handleUseSample(sample: SampleStory) {
    onError(null);
    onLanguageChange(sample.languageCode);
    const mergedVocab = Array.from(new Set([...vocabulary, ...sample.vocabulary])).slice(0, 20);
    onVocabularyChange(mergedVocab);
    onCapturedSegment(
      {
        id: `sample-${Date.now()}`,
        role: "initial",
        languageCode: sample.languageCode,
        rawTranscript: sample.rawTranscript,
        cleanedText: sample.cleanedText,
        corrections: [],
        provider: "sample",
      },
      true
    );
  }

  function handleTypedSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = typedNote.trim();
    if (clean.length < 8) {
      setMicNote("Write at least one full sentence so BolPost has real details to draft from.");
      return;
    }
    setMicNote(null);
    onError(null);
    onCapturedSegment(
      {
        id: `typed-${Date.now()}`,
        role: "initial",
        languageCode,
        rawTranscript: clean,
        cleanedText: clean,
        corrections: [],
        provider: "typed",
      },
      true
    );
  }

  const disabledAll = isBusy || isTranscribing;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            1. Speak what actually happened
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Up to 29 seconds in any of 11 Indian languages or code-mix. Audio is sent to Sarvam AI only after you press stop.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor={langSelectId} className="text-xs font-medium text-slate-600">
            Speaking in
          </label>
          <select
            id={langSelectId}
            value={languageCode}
            onChange={(e) => onLanguageChange(e.target.value as AppLanguageCode)}
            disabled={isRecording || disabledAll}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:bg-white"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeName} ({lang.name})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Broadcast Recording Deck */}
      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-5">
        <div className="flex flex-col items-center justify-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
          <div className="flex items-center gap-4">
            {!isRecording ? (
              <button
                type="button"
                onClick={startRecording}
                disabled={disabledAll}
                className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-red-600 text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-50"
                aria-label="Start recording voice note"
              >
                <Mic className="h-7 w-7" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white shadow-sm ring-4 ring-red-200 transition-colors hover:bg-slate-800"
                aria-label="Stop recording voice note"
              >
                <Square className="h-6 w-6 fill-current" aria-hidden="true" />
              </button>
            )}

            <div>
              <div className="flex items-center justify-center gap-2 sm:justify-start">
                <span
                  className={`inline-block h-2.5 w-2.5 rounded-full ${
                    isRecording
                      ? "animate-pulse bg-red-600"
                      : isTranscribing
                        ? "animate-pulse bg-blue-600"
                        : "bg-slate-300"
                  }`}
                  aria-hidden="true"
                />
                <span className="text-base font-semibold text-slate-900" aria-live="polite">
                  {isRecording
                    ? `Recording · 00:${String(elapsedSec).padStart(2, "0")} / 00:${MAX_RECORD_SECONDS}`
                    : isTranscribing
                      ? "Cleaning speech with Sarvam Dictate…"
                      : "Tap the mic and talk naturally"}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {isRecording
                  ? "Ramble freely — fillers and self-corrections are cleaned automatically."
                  : "We ask browser mic permission only when you press record. Nothing is published automatically."}
              </p>
            </div>
          </div>

          {/* Live audio level bars */}
          <div className="flex h-10 items-end gap-1" aria-hidden="true">
            {[0.25, 0.55, 0.9, 0.7, 1, 0.65, 0.85, 0.45, 0.75, 0.35].map((weight, idx) => {
              const heightPct = isRecording
                ? Math.max(18, Math.min(100, Math.round(audioLevel * weight * 110)))
                : 18;
              return (
                <span
                  key={idx}
                  className={`w-1.5 rounded-full transition-all duration-75 ${
                    isRecording ? "bg-red-600" : "bg-slate-300"
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              );
            })}
          </div>
        </div>

        {micNote && (
          <p role="status" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {micNote}
          </p>
        )}
      </div>

      {/* Custom Vocabulary Chips (powered by Sarvam Dictate vocabulary) */}
      <div className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={vocabInputId} className="text-xs font-semibold text-slate-700">
            Protected names & terms (Sarvam Dictate vocabulary)
          </label>
          <span className="text-xs text-slate-500">
            Keeps Indian names, startups, and product terms spelled right
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {vocabulary.map((word) => (
            <span
              key={word}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800"
            >
              {word}
              <button
                type="button"
                onClick={() => onVocabularyChange(vocabulary.filter((w) => w !== word))}
                aria-label={`Remove ${word} from protected vocabulary`}
                className="rounded-full p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}

          <div className="inline-flex items-center gap-1">
            <input
              id={vocabInputId}
              type="text"
              value={vocabDraft}
              onChange={(e) => setVocabDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addVocabWord();
                }
              }}
              placeholder="Add name or handle"
              maxLength={48}
              className="w-36 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
            />
            <button
              type="button"
              onClick={addVocabWord}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add
            </button>
          </div>
        </div>
      </div>

      {/* Instant 1-Tap Sample Stories + Type Fallback */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Sparkles className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
            No mic right now? Test the live pipeline with a sample story:
          </span>
          <button
            type="button"
            onClick={() => setShowTypeMode((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
          >
            <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            {showTypeMode ? "Hide type box" : "Or type your own note"}
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {SAMPLE_STORIES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={disabledAll || isRecording}
              onClick={() => handleUseSample(sample)}
              className="flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left transition-colors hover:border-blue-400 hover:bg-blue-50/40 disabled:opacity-50"
            >
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900">
                <Volume2 className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                {sample.label}
              </span>
              <span className="mt-0.5 text-[11px] text-slate-500">{sample.badge} · Sample</span>
            </button>
          ))}
        </div>

        {showTypeMode && (
          <form onSubmit={handleTypedSubmit} className="mt-3 space-y-2">
            <label htmlFor={textNoteId} className="block text-xs font-medium text-slate-700">
              Type or paste a raw update (any Indian language or English)
            </label>
            <textarea
              id={textNoteId}
              rows={3}
              value={typedNote}
              onChange={(e) => setTypedNote(e.target.value)}
              placeholder="Example: Aaj humne payment bug fix kiya jo 3 din se atak raha tha..."
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={disabledAll || typedNote.trim().length < 8}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                Use this note
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
