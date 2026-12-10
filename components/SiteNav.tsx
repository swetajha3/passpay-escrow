"use client";

import Link from "next/link";
import { Icon } from "./ui";

/* ---------- Clickable logo ---------- */

/**
 * The PassPay mark + wordmark, linking home.
 * On the home page it is a plain hash link (the tabs listen for
 * hashchange) and scrolls to the top; elsewhere it is a Next Link.
 */
export function LogoLink({
  onHome = false,
  subtitle = false,
}: {
  onHome?: boolean;
  subtitle?: boolean;
}) {
  const content = (
    <>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-on-accent">
        <Icon name="shield" className="h-4 w-4" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-[15px] font-semibold tracking-tight text-white">
          PassPay
        </span>
        {subtitle && (
          <span className="hidden text-[11px] text-slate-400 min-[400px]:block">
            Seedless · Escrow-protected · Local QR
          </span>
        )}
      </span>
    </>
  );
  const className =
    "flex min-w-0 items-center gap-2.5 rounded-lg transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

  if (onHome) {
    return (
      <a
        href="#wallet"
        aria-label="PassPay home"
        className={className}
        onClick={() => window.scrollTo({ top: 0 })}
      >
        {content}
      </a>
    );
  }
  return (
    <Link href="/" aria-label="PassPay home" className={className}>
      {content}
    </Link>
  );
}
