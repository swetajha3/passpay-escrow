"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./ui";

export type ConfirmRow = { label: string; value: string; mono?: boolean };

export type ConfirmRequest = {
  title: string;
  /** One sentence on what happens if the user confirms. */
  message: string;
  rows: ConfirmRow[];
  confirmLabel: string;
  /** "money" for actions that move funds or cannot be undone. */
  tone?: "money" | "neutral";
};

type Pending = ConfirmRequest & { resolve: (ok: boolean) => void };

/**
 * A styled, keyboard-accessible replacement for window.confirm().
 *
 *   const { confirm, confirmDialog } = useConfirm();
 *   if (!(await confirm({...}))) return;
 *   ...render {confirmDialog} somewhere in the component.
 *
 * Focus starts on Cancel so a stray Enter never authorizes a signature.
 * Escape and the backdrop both cancel.
 */
export function useConfirm() {
  const [pending, setPending] = useState<Pending | null>(null);

  const confirm = useCallback(
    (request: ConfirmRequest) =>
      new Promise<boolean>((resolve) => setPending({ ...request, resolve })),
    [],
  );

  const settle = useCallback(
    (ok: boolean) => {
      pending?.resolve(ok);
      setPending(null);
    },
    [pending],
  );

  const confirmDialog: ReactNode = pending ? (
    <ConfirmDialog request={pending} onSettle={settle} />
  ) : null;

  return { confirm, confirmDialog };
}

function ConfirmDialog({
  request,
  onSettle,
}: {
  request: ConfirmRequest;
  onSettle: (ok: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const money = request.tone === "money";

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      // Escape key: treat as Cancel.
      onCancel={(event) => {
        event.preventDefault();
        onSettle(false);
      }}
      // Click on the backdrop (outside the panel): Cancel.
      onClick={(event) => {
        if (event.target === event.currentTarget) onSettle(false);
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-0 text-slate-100 shadow-2xl shadow-black/40"
    >
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
              money ? "bg-amber-500/15 text-amber-300" : "bg-blue-500/15 text-blue-300"
            }`}
          >
            <Icon name={money ? "alert" : "shield"} className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 id="confirm-title" className="text-[15px] font-medium text-white">
              {request.title}
            </h2>
            <p id="confirm-message" className="mt-1 text-sm leading-relaxed text-slate-400">
              {request.message}
            </p>
          </div>
        </div>

        <dl className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/60 text-sm">
          {request.rows.map((row) => (
            <div key={row.label} className="flex flex-col gap-0.5 px-3 py-2.5 sm:flex-row sm:justify-between sm:gap-4">
              <dt className="shrink-0 text-slate-400">{row.label}</dt>
              <dd
                className={`min-w-0 break-all text-slate-100 sm:text-right ${
                  row.mono ? "font-mono text-xs leading-5" : "font-medium"
                }`}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            autoFocus
            onClick={() => onSettle(false)}
            className="min-h-11 rounded-xl border border-slate-700 bg-slate-900 px-4 font-semibold text-slate-100 transition hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSettle(true)}
            className={`min-h-11 rounded-xl px-4 font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 ${
              money
                ? "bg-amber-500 text-on-bright hover:bg-amber-400"
                : "bg-blue-600 text-on-accent hover:bg-blue-500"
            }`}
          >
            {request.confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
