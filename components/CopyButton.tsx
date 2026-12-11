"use client";

import { useState } from "react";

/* Inline icons (kept local: ui.tsx imports this file). */
function CopyGlyph({ done }: { done: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0"
    >
      {done ? (
        <path d="m5 12 5 5 9-10" />
      ) : (
        <>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15V6a2 2 0 0 1 2-2h8" />
        </>
      )}
    </svg>
  );
}

export function CopyButton({
  value,
  label,
  text = "Copy",
  iconOnly = false,
}: {
  value: string;
  /** What is copied, for screen readers: "Copy {label}". */
  label: string;
  /** Visible button text. */
  text?: string;
  /** Compact icon button; shows a check and "Copied!" briefly. */
  iconOnly?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked (permissions, insecure context).
      setFailed(true);
      setTimeout(() => setFailed(false), 2500);
    }
  }

  const tone = copied
    ? "border-emerald-400/40 text-emerald-300"
    : failed
      ? "border-rose-400/40 text-rose-300"
      : "border-line text-slate-400 hover:border-purple-400/50 hover:text-white";

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={
        copied ? `${label} copied` : failed ? `Could not copy ${label}; select it manually` : `Copy ${label}`
      }
      title={iconOnly ? `Copy ${label}` : undefined}
      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border bg-raised text-xs font-medium transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
        iconOnly ? "h-7 min-w-7 justify-center px-1.5" : "min-h-7 px-2"
      } ${tone}`}
    >
      <CopyGlyph done={copied} />
      {iconOnly ? (copied ? <span>Copied!</span> : null) : copied ? "Copied!" : failed ? "Copy failed" : text}
    </button>
  );
}

/** Shortens a Stellar address for compact display: GABC…WXYZ */
export function shortAddress(address: string) {
  return address.length > 12
    ? `${address.slice(0, 4)}…${address.slice(-4)}`
    : address;
}
