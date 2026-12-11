"use client"; // Error boundaries must be Client Components.

import Link from "next/link";
import { useEffect } from "react";
import { CONTACT_EMAIL, CONTACT_MAILTO, ISSUES_URL } from "@/lib/links";
import { PageShell } from "@/components/PageShell";

/**
 * Shown when something on the page crashes while rendering.
 * No transaction is ever signed from here; the user can retry or go home.
 */
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  // Server errors arrive with a digest (an ID for the server log), not details.
  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : "";

  return (
    <PageShell>
    <div className="mx-auto flex w-full max-w-md flex-col gap-5 py-10">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 text-rose-300">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="h-6 w-6"
        >
          <path d="M12 3 2 20h20z" />
          <path d="M12 10v4M12 17h.01" />
        </svg>
      </span>
      <div className="space-y-2">
        <h1 className="text-lg font-medium text-white">This page hit a problem</h1>
        <p className="text-sm leading-relaxed text-slate-400">
          Something went wrong while showing PassPay. Nothing was signed or sent
          because of this error. Try again; if it keeps happening, reload the page.
        </p>
        {digest && (
          <p className="font-mono text-xs text-slate-500">Error reference: {digest}</p>
        )}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => retry()}
          className="min-h-10 flex-1 rounded-lg bg-indigo-600 px-4 text-[13px] font-medium text-on-accent transition hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg border border-slate-800 px-4 text-[13px] font-medium text-slate-100 transition hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
        >
          Back to PassPay
        </Link>
      </div>
      <a
        href={ISSUES_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm text-indigo-400 underline underline-offset-2 transition hover:text-indigo-300"
      >
        Report this problem on GitHub<span className="sr-only"> (opens in a new tab)</span>
      </a>
      <p className="text-sm text-slate-400">
        Or email{" "}
        <a
          href={CONTACT_MAILTO}
          className="break-all text-indigo-400 underline underline-offset-2 transition hover:text-indigo-300"
        >
          {CONTACT_EMAIL}
        </a>
      </p>
    </div>
    </PageShell>
  );
}
