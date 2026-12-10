"use client";

import { useState } from "react";

export function CopyButton({
  value,
  label,
  text = "Copy",
}: {
  value: string;
  /** What is copied, for screen readers: "Copy {label}". */
  label: string;
  /** Visible button text. */
  text?: string;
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

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={
        copied ? `${label} copied` : failed ? `Could not copy ${label}; select it manually` : `Copy ${label}`
      }
      className={`shrink-0 rounded-lg border px-2 py-1 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
        copied
          ? "border-emerald-500/50 text-emerald-300"
          : failed
            ? "border-red-500/50 text-red-300"
            : "border-slate-700 text-slate-300 hover:border-slate-600 hover:bg-slate-800 hover:text-white"
      }`}
    >
      {copied ? "Copied" : failed ? "Copy failed" : text}
    </button>
  );
}

/** Shortens a Stellar address for compact display: GABC…WXYZ */
export function shortAddress(address: string) {
  return address.length > 12
    ? `${address.slice(0, 4)}…${address.slice(-4)}`
    : address;
}
