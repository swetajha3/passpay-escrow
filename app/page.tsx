import Link from "next/link";
import { TypingTagline } from "@/components/landing/TypingTagline";
import { LogoLink } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Icon } from "@/components/ui";

const TAGLINE = "Pay with a fingerprint. Release only when the work is done.";

export default function Landing() {
  return (
    <div className="flex min-h-screen flex-col text-slate-100">
      <header className="animate-slide-down mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <LogoLink />
        <ThemeToggle />
      </header>

      <main id="main" className="flex flex-1 items-center px-4 py-16 sm:px-6">
        <div className="mx-auto w-full max-w-5xl text-center">
          <h1 className="animate-rise-in text-[clamp(3rem,10vw,8rem)] font-black leading-[0.95] tracking-[-0.055em] text-white">
            PassPay <span className="text-shiny">Escrow</span>
          </h1>

          <div className="animate-rise-in mt-10 flex flex-col items-center justify-center gap-6 [animation-delay:120ms] sm:mt-12 lg:flex-row lg:gap-10">
            <TypingTagline
              text={TAGLINE}
              className="max-w-md text-[clamp(1.125rem,1.8vw,1.375rem)] font-medium leading-snug tracking-[-0.01em] text-slate-400 lg:max-w-none lg:whitespace-nowrap"
            />
            <Link
              href="/app#wallet"
              className="btn-white group inline-flex min-h-14 shrink-0 items-center justify-center gap-3 rounded-full px-9 text-base font-semibold transition-all duration-150 hover:scale-[1.015] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-4 focus-visible:ring-offset-canvas"
            >
              Get started
              <Icon name="arrowRight" className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
            </Link>
          </div>

          <p className="mt-16 text-balance text-[12px] font-medium tracking-wide text-slate-500">
            Stellar Testnet · Passkey sign‑in · USDC escrow · Local QR pay
          </p>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
