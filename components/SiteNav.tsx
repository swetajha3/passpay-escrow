"use client";

import Link from "next/link";

/* ---------- Clickable logo ---------- */

/**
 * The PassPay Escrow "PE" monogram, linking home.
 * On the home page it is a plain hash link (the tabs listen for
 * hashchange) and scrolls to the top; elsewhere it is a Next Link.
 */
export function LogoLink({ onHome = false }: { onHome?: boolean }) {
  // "PE" monogram in a see-through ring: the background video shows
  // through, and the E is the cyan accent.
  const content = (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-transparent text-[15px] font-extrabold tracking-[-0.04em] text-white transition-colors duration-150 group-hover:border-accent-400/60"
    >
      P<span className="text-accent-400">E</span>
    </span>
  );
  const className =
    "group flex shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

  if (onHome) {
    return (
      <a
        href="#wallet"
        aria-label="PassPay Escrow home"
        className={className}
        onClick={() => window.scrollTo({ top: 0 })}
      >
        {content}
      </a>
    );
  }
  return (
    <Link href="/" aria-label="PassPay Escrow home" className={className}>
      {content}
    </Link>
  );
}
