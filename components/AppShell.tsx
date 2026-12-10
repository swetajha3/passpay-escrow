"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { APP_LINKS, CONTACT_EMAIL, CONTACT_MAILTO, ISSUES_URL, PAGE_LINKS } from "@/lib/links";
import { CopyButton, shortAddress } from "./CopyButton";
import { LogoLink } from "./SiteNav";
import { SiteFooter } from "./SiteFooter";
import { SmartLink } from "./SmartLink";
import { ThemeToggle } from "./ThemeToggle";
import { Icon, type IconName } from "./ui";

/** The home page's sections, shown as a vertical list in the sidebar. */
export type ShellTabs = {
  items: readonly { id: string; label: string; icon: IconName }[];
  active: string;
  onSelect: (id: string) => void;
};

type Wallets = { passkey: string; fystack: string };

const navItem =
  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400";
const navIdle = "text-slate-400 hover:bg-slate-900 hover:text-white";
const navOn = "bg-slate-800/70 text-white";

/* ---------- Sidebar contents (shared by desktop aside and mobile drawer) ---------- */

function SidebarContent({
  tabs,
  wallets,
  onNavigate,
}: {
  tabs?: ShellTabs;
  wallets?: Wallets;
  /** Called after any choice, so the mobile drawer can close. */
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const onHome = !!tabs;

  function closeAfterLink(event: MouseEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest("a")) onNavigate?.();
  }

  return (
    <div className="flex min-h-full flex-col gap-10 px-5 py-7" onClick={closeAfterLink}>
      <div className="space-y-3">
        <LogoLink onHome={onHome} />
        <p className="flex items-center gap-1.5 text-[11px] text-amber-300">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
          Stellar Testnet · sandbox
        </p>
      </div>

      <nav aria-label="App sections">
        <h2 className="mb-2 px-2.5 text-[11px] text-slate-500">App</h2>
        <ul className="space-y-0.5">
          {tabs
            ? tabs.items.map((tab) => {
                const on = tab.id === tabs.active;
                return (
                  <li key={tab.id}>
                    <button
                      type="button"
                      aria-current={on ? "page" : undefined}
                      aria-controls={`panel-${tab.id}`}
                      onClick={() => {
                        tabs.onSelect(tab.id);
                        onNavigate?.();
                      }}
                      className={`${navItem} ${on ? navOn : navIdle}`}
                    >
                      <Icon name={tab.icon} className="h-4 w-4 shrink-0" />
                      {tab.label}
                    </button>
                  </li>
                );
              })
            : APP_LINKS.map((link) => (
                <li key={link.href}>
                  <SmartLink href={link.href} className={`${navItem} ${navIdle}`}>
                    {link.label}
                  </SmartLink>
                </li>
              ))}
        </ul>
      </nav>

      <nav aria-label="More pages">
        <h2 className="mb-2 px-2.5 text-[11px] text-slate-500">More</h2>
        <ul className="space-y-0.5">
          {PAGE_LINKS.map((link) => {
            const on = pathname === link.href;
            return (
              <li key={link.href}>
                <SmartLink
                  href={link.href}
                  aria-current={on ? "page" : undefined}
                  className={`${navItem} ${on ? navOn : navIdle}`}
                >
                  {link.label}
                </SmartLink>
              </li>
            );
          })}
        </ul>
      </nav>

      {wallets && (
        <section aria-label="Connected wallets" className="space-y-3">
          <h2 className="px-2.5 text-[11px] text-slate-500">Wallets</h2>
          {(
            [
              ["Passkey", wallets.passkey],
              ["Fystack", wallets.fystack],
            ] as const
          ).map(([label, address]) => (
            <div key={label} className="flex items-center justify-between gap-2 px-2.5 text-[12px]">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${address ? "bg-emerald-400" : "bg-slate-600"}`}
                  aria-hidden="true"
                />
                <span className="text-slate-400">{label}</span>
                <span className="truncate font-mono text-slate-200" title={address || undefined}>
                  {address ? shortAddress(address) : <span className="font-sans text-slate-500">not connected</span>}
                </span>
              </span>
              {address && <CopyButton value={address} label={`${label} address`} />}
            </div>
          ))}
        </section>
      )}

      <div className="mt-auto space-y-4 px-2.5 text-[12px] text-slate-500">
        <div className="flex items-center justify-between">
          Appearance
          <ThemeToggle />
        </div>
        <a
          href={CONTACT_MAILTO}
          className="block break-all transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400"
        >
          {CONTACT_EMAIL}
        </a>
        <a
          href={ISSUES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400"
        >
          Report an issue
          <Icon name="external" className="h-3 w-3" />
          <span className="sr-only"> (opens GitHub in a new tab)</span>
        </a>
      </div>
    </div>
  );
}

/* ---------- Mobile drawer ---------- */

function MobileDrawer({ tabs, wallets }: { tabs?: ShellTabs; wallets?: Wallets }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  // A modal <dialog> traps focus, closes on Escape and hides the page
  // behind it from screen readers.
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition hover:bg-slate-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true" className="h-5 w-5">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>

      <dialog
        ref={dialog}
        aria-label="Menu"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
        className="drawer m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-slate-800 bg-slate-950 p-0 text-slate-100"
      >
        <div className="scroll-area relative h-full">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="absolute right-3 top-6 z-10 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
          {open && <SidebarContent tabs={tabs} wallets={wallets} onNavigate={() => setOpen(false)} />}
        </div>
      </dialog>
    </>
  );
}

/* ---------- Shell ---------- */

/**
 * Page layout: a vertical sidebar (desktop) or slide-in drawer (phones)
 * beside a calm, centred content column.
 */
export function AppShell({
  children,
  tabs,
  wallets,
}: {
  children: ReactNode;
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
    <div className="min-h-screen bg-slate-950 text-slate-100 md:flex">
      <a
        href="#main"
        onClick={skipToContent}
        className="sr-only z-50 rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium text-on-accent focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-slate-800/70 md:block">
        <div className="scroll-area h-full">
          <SidebarContent tabs={tabs} wallets={wallets} />
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-800/70 bg-slate-950/90 px-5 py-3 backdrop-blur-md md:hidden">
        <LogoLink onHome={!!tabs} />
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-amber-300">Testnet</span>
          <MobileDrawer tabs={tabs} wallets={wallets} />
        </div>
      </header>

      <div className="flex min-w-0 flex-1 flex-col">
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 outline-none sm:px-10 md:py-16"
        >
          {children}
        </main>
        <SiteFooter />
      </div>
    </div>
  );
}
