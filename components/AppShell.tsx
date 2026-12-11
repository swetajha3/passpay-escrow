"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { CONTACT_EMAIL, CONTACT_MAILTO, ISSUES_URL, PAGE_LINKS } from "@/lib/links";
import { CopyButton, shortAddress } from "./CopyButton";
import { LogoLink } from "./SiteNav";
import { SiteFooter } from "./SiteFooter";
import { SmartLink } from "./SmartLink";
import { ThemeToggle } from "./ThemeToggle";
import { focusRing, Icon, type IconName } from "./ui";

/** The home page's steps, shown as a segmented control. */
export type ShellTabs = {
  items: readonly { id: string; label: string; icon: IconName }[];
  active: string;
  onSelect: (id: string) => void;
};

type Wallets = { passkey: string; fystack: string };

/* ---------- Menu drawer (secondary pages, contact) ---------- */

function MenuDrawer() {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  // A modal <dialog> traps focus, closes on Escape and hides the page
  // behind it from screen readers.
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const item = `flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm transition-all duration-150 ${focusRing}`;

  return (
    <>
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={`flex h-9 w-9 items-center justify-center rounded-xl border border-line text-slate-300 transition-all duration-150 hover:border-line-strong hover:bg-raised hover:text-white ${focusRing}`}
      >
        <Icon name="menu" className="h-4 w-4" />
      </button>

      <dialog
        ref={dialog}
        aria-label="Menu"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
          else if ((event.target as HTMLElement).closest("a")) setOpen(false);
        }}
        className="drawer m-0 ml-auto h-dvh max-h-none w-80 max-w-[88vw] border-l border-line bg-surface/90 p-0 text-slate-100 backdrop-blur-2xl"
      >
        <div className="scroll-area flex h-full flex-col gap-8 px-5 py-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white">Menu</span>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setOpen(false)}
              className={`flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-raised hover:text-white ${focusRing}`}
            >
              <Icon name="x" className="h-4 w-4" />
            </button>
          </div>

          <nav aria-label="More pages">
            <ul className="space-y-1">
              <li>
                <SmartLink href="/" className={`${item} text-slate-300 hover:bg-raised hover:text-white`}>
                  Home
                </SmartLink>
              </li>
              <li>
                <SmartLink
                  href="/app#wallet"
                  aria-current={pathname === "/app" ? "page" : undefined}
                  className={`${item} ${pathname === "/app" ? "bg-raised text-white" : "text-slate-300 hover:bg-raised hover:text-white"}`}
                >
                  App
                </SmartLink>
              </li>
              {PAGE_LINKS.map((link) => {
                const on = pathname === link.href;
                return (
                  <li key={link.href}>
                    <SmartLink
                      href={link.href}
                      aria-current={on ? "page" : undefined}
                      className={`${item} ${on ? "bg-raised text-white" : "text-slate-300 hover:bg-raised hover:text-white"}`}
                    >
                      {link.label}
                    </SmartLink>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="mt-auto space-y-3 border-t border-line pt-5 text-[13px] text-slate-500">
            <div className="flex items-center justify-between">
              Appearance
              <ThemeToggle />
            </div>
            <a href={CONTACT_MAILTO} className={`block break-all rounded transition hover:text-white ${focusRing}`}>
              {CONTACT_EMAIL}
            </a>
            <a
              href={ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-1 rounded transition hover:text-white ${focusRing}`}
            >
              Report an issue
              <Icon name="external" className="h-3 w-3" />
              <span className="sr-only"> (opens GitHub in a new tab)</span>
            </a>
          </div>
        </div>
      </dialog>
    </>
  );
}

/* ---------- Identity pills ---------- */

function IdentityPills({ wallets }: { wallets: Wallets }) {
  const rows = [
    { key: "passkey", label: "Passkey Wallet", address: wallets.passkey, icon: "fingerprint" as const },
    { key: "fystack", label: "Fystack MPC", address: wallets.fystack, icon: "lock" as const },
  ];
  return (
    <ul aria-label="Connected wallets" className="grid grid-cols-2 gap-2">
      {rows.map((row) => {
        const on = !!row.address;
        return (
          <li
            key={row.key}
            className="liquid-glass relative flex min-h-12 items-center gap-2.5 rounded-2xl py-1.5 pl-3 pr-1.5"
          >
            <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-raised text-slate-400">
              <Icon name={row.icon} className="h-3.5 w-3.5" />
              <span
                aria-hidden="true"
                className={`absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full ring-2 ring-surface ${on ? "bg-emerald-400" : "bg-slate-600"}`}
              />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[11px] text-slate-500">{row.label}</span>
              {on ? (
                <span className="block truncate font-mono text-[12px] text-slate-100" title={row.address}>
                  {shortAddress(row.address)}
                </span>
              ) : (
                <span className="block text-[12px] text-slate-500">Not connected</span>
              )}
            </span>
            {on && row.key === "fystack" && (
              <CopyButton value={row.address} label="Fystack address" iconOnly />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- Segmented step switcher ---------- */

function StepSwitcher({ tabs }: { tabs: ShellTabs }) {
  const index = Math.max(0, tabs.items.findIndex((t) => t.id === tabs.active));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(event: KeyboardEvent) {
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + tabs.items.length) % tabs.items.length;
    tabs.onSelect(tabs.items[next].id);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="PassPay steps"
      onKeyDown={onKeyDown}
      className="liquid-glass relative grid grid-cols-3 rounded-2xl p-1"
    >
      {/* Sliding active background. */}
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 rounded-xl border border-white/15 bg-white/[0.07] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] transition-transform light:border-black/10 light:bg-black/[0.05] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{
          width: `calc((100% - 0.5rem) / ${tabs.items.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {tabs.items.map((tab, i) => {
        const on = i === index;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={on}
            aria-controls={`panel-${tab.id}`}
            tabIndex={on ? 0 : -1}
            onClick={() => tabs.onSelect(tab.id)}
            className={`relative z-10 flex min-h-10 items-center justify-center gap-2 rounded-xl px-2 text-[13px] font-medium transition-colors duration-150 ${focusRing} ${
              on ? "text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] transition-colors duration-150 ${
                on ? "bg-brand text-on-brand" : "bg-raised text-slate-500 ring-1 ring-inset ring-line"
              }`}
            >
              {i + 1}
            </span>
            <span className="truncate">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Shell ---------- */

/**
 * Page layout: a compact sticky top bar over a left-aligned column that
 * uses the full width on laptops. In the app the column opens with the
 * connected wallets and the three-step switcher.
 */
export function AppShell({
  children,
  intro,
  tabs,
  wallets,
}: {
  children: ReactNode;
  /** Page heading shown above the wallets and the step switcher. */
  intro?: ReactNode;
  tabs?: ShellTabs;
  wallets?: Wallets;
}) {
  // Hash links like "#main" would change the home page's tab, so the skip
  // link moves focus directly.
  function skipToContent(event: MouseEvent) {
    event.preventDefault();
    const main = document.getElementById("main");
    main?.focus({ preventScroll: true });
    main?.scrollIntoView();
  }

  return (
    <div className="relative flex min-h-screen flex-col text-slate-100">
      {/* Fine vertical guides at the edges of the content column (desktop). */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-0 left-1/2 -z-[1] hidden w-full max-w-6xl -translate-x-1/2 border-x border-white/[0.05] lg:block light:border-black/[0.05]"
      />
      <a
        href="#main"
        onClick={skipToContent}
        className="sr-only z-50 rounded-xl bg-brand px-4 py-3 text-sm font-medium text-on-brand focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <header className="animate-slide-down sticky top-0 z-30 border-b border-line bg-[#0c0c0c]/55 backdrop-blur-xl light:bg-white/75">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <LogoLink onHome={!!tabs} />
          <nav aria-label="Pages" className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {PAGE_LINKS.map((link) => (
                <li key={link.href}>
                  <SmartLink
                    href={link.href}
                    className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium text-slate-400 transition-colors duration-150 hover:bg-white/[0.06] hover:text-white light:hover:bg-black/[0.04] ${focusRing}`}
                  >
                    {link.label}
                  </SmartLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-2.5 py-1 text-[11px] font-medium text-emerald-300">
              <span aria-hidden="true" className="live-dot h-1.5 w-1.5 rounded-full bg-emerald-400 text-emerald-400" />
              Stellar Testnet
            </span>
            <span className="hidden sm:block">
              <ThemeToggle />
            </span>
            <MenuDrawer />
          </div>
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 outline-none sm:px-6 lg:py-12"
      >
        {intro}
        {wallets && (
          <div className="lg:max-w-2xl">
            <IdentityPills wallets={wallets} />
          </div>
        )}
        {tabs && (
          <div className="sticky top-[3.75rem] z-20 -mx-1 px-1">
            <StepSwitcher tabs={tabs} />
          </div>
        )}
        {tabs ? children : <div className="max-w-2xl space-y-5">{children}</div>}
      </main>
      <SiteFooter />
    </div>
  );
}
