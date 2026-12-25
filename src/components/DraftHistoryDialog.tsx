"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Trash2, X, Clock, ShieldCheck } from "lucide-react";
import { LANGUAGE_MAP } from "@/lib/languages";
import type { SavedSession } from "@/lib/types";

interface DraftHistoryDialogProps {
  open: boolean;
  sessions: SavedSession[];
  onClose: () => void;
  onSelectSession: (session: SavedSession) => void;
  onDeleteSession: (id: string) => void;
  onClearAll: () => void;
}

export function DraftHistoryDialog({
  open,
  sessions,
  onClose,
  onSelectSession,
  onDeleteSession,
  onClearAll,
}: DraftHistoryDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      setConfirmClearAll(false);
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  function handleDialogClose() {
    if (dialogRef.current) {
      dialogRef.current.returnValue = "";
    }
    setConfirmClearAll(false);
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleDialogClose}
      className="m-auto w-[min(92vw,34rem)] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div>
          <h1 id={titleId} className="text-base font-bold text-slate-900">
            Saved drafts (stored only on this device)
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            BolPost stores nothing on our servers. Delete any draft or wipe everything anytime.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close saved drafts dialog"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[60vh] overflow-y-auto p-5">
        {sessions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            No saved drafts yet. Generate your first truth-verified post and it will appear here.
          </p>
        ) : (
          <ul className="space-y-3">
            {sessions.map((sess) => {
              const lang = LANGUAGE_MAP[sess.primaryLanguage];
              const preview = sess.drafts[0]?.text || sess.segments[0]?.cleanedText || "";
              const passed = sess.drafts.every((d) => d.audit.passedTruthGate);
              return (
                <li
                  key={sess.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 transition-colors hover:border-blue-300"
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSession(sess);
                        onClose();
                      }}
                      className="flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {new Date(sess.createdAt).toLocaleString()}
                        </span>
                        <span className="rounded bg-white px-1.5 py-0.5 font-medium text-slate-700">
                          {lang?.nativeName || sess.primaryLanguage}
                        </span>
                        {passed && (
                          <span className="inline-flex items-center gap-0.5 text-emerald-700">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            Prism verified
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-sm text-slate-900">{preview}</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteSession(sess.id)}
                      aria-label="Delete this saved draft"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
        {sessions.length > 0 && !confirmClearAll && (
          <button
            type="button"
            onClick={() => setConfirmClearAll(true)}
            className="text-xs font-semibold text-red-700 hover:underline"
          >
            Delete all local data
          </button>
        )}

        {confirmClearAll && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-red-800">Delete all {sessions.length} drafts?</span>
            <button
              type="button"
              onClick={() => {
                onClearAll();
                setConfirmClearAll(false);
              }}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
            >
              Confirm delete
            </button>
            <button
              type="button"
              autoFocus
              onClick={() => setConfirmClearAll(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              Cancel
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="ml-auto rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
        >
          Done
        </button>
      </div>
    </dialog>
  );
}
