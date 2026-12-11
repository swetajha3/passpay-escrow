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
      <span className="btn-primary flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-on-accent">
        <Icon name="shield" className="h-4 w-4" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-[15px] font-semibold tracking-[-0.02em] text-white">
          passpay<span className="text-slate-500">-escrow</span>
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
    "flex min-w-0 items-center gap-2.5 rounded-lg transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400";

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
