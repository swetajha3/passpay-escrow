"use client";

import { useState } from "react";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked; the address is still visible to select.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${label}`}
      className={`shrink-0 rounded-lg border px-2 py-1 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
        copied
          ? "border-emerald-500/50 text-emerald-300"
          : "border-slate-700 text-slate-300 hover:bg-slate-800"
      }`}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/** Shortens a Stellar address for compact display: GABC…WXYZ */
export function shortAddress(address: string) {
  return address.length > 12
    ? `${address.slice(0, 4)}…${address.slice(-4)}`
    : address;
}
