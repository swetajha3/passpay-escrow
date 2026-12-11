import Link from "next/link";
import { TypingTagline } from "@/components/landing/TypingTagline";
import { LogoLink } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Icon } from "@/components/ui";

const TAGLINE = "Pay with a fingerprint. Release only when the work is done.";

export default function Landing() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-slate-100">
      <header className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
        <LogoLink />
        <ThemeToggle />
      </header>

      <main id="main" className="flex flex-1 items-center px-4 py-16 sm:px-6">
        <div className="mx-auto w-full max-w-5xl text-center">
          <h1 className="font-display text-[clamp(3.5rem,11vw,9rem)] font-medium leading-[0.95] tracking-[-0.02em] text-white">
            PassPay <em className="font-normal text-neon-400">Escrow</em>
          </h1>

          <div className="mt-10 flex flex-col items-center justify-center gap-6 sm:mt-12 lg:flex-row lg:gap-10">
            <TypingTagline
              text={TAGLINE}
              className="max-w-md font-display text-[clamp(1.5rem,2.4vw,1.875rem)] leading-snug text-slate-300 lg:max-w-none lg:whitespace-nowrap"
            />
            <Link
              href="/app#wallet"
              className="group inline-flex min-h-14 shrink-0 items-center justify-center gap-3 rounded-full bg-brand px-9 text-base font-semibold text-on-neon transition-colors duration-150 hover:bg-brand-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-400 focus-visible:ring-offset-4 focus-visible:ring-offset-canvas"
            >
              Get started
              <Icon name="arrowRight" className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
            </Link>
          </div>

          <p className="mt-16 text-balance text-[12px] tracking-wide text-slate-500">
            Stellar Testnet · Passkey sign‑in · USDC escrow · Local QR pay
          </p>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
