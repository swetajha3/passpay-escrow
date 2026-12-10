"use client";

import type { ReactNode } from "react";
import { CopyButton, shortAddress } from "./CopyButton";
import { Icon } from "./ui";

function AddressPill({
  label,
  icon,
  address,
}: {
  label: string;
  icon: "key" | "lock";
  address: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 px-2.5 py-2 sm:gap-2 sm:px-3">
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${address ? "bg-emerald-400" : "bg-slate-600"}`}
        aria-hidden="true"
      />
      <Icon name={icon} className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      <span className="sr-only text-xs text-slate-400 sm:not-sr-only">{label}</span>
      {address ? (
        <>
          <span className="truncate font-mono text-xs text-slate-100" title={address}>
            {shortAddress(address)}
          </span>
          <span className="ml-auto">
            <CopyButton value={address} label={`${label} address`} />
          </span>
        </>
      ) : (
        <span className="ml-auto truncate text-xs text-slate-500">Not connected</span>
      )}
    </div>
  );
}

export function TopBar({
  passkeyAddress,
  fystackAddress,
  children,
}: {
  passkeyAddress: string;
  fystackAddress: string;
  /** Rendered at the bottom of the sticky header (the tab bar). */
  children?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 pb-3 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-900/40">
              <Icon name="shield" className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <h1 className="text-lg font-bold tracking-tight text-white">PassPay</h1>
              <p className="text-xs text-slate-400">Seedless · Escrow-protected · Local QR</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" aria-hidden="true" />
            Testnet / Sandbox
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <AddressPill label="Passkey" icon="key" address={passkeyAddress} />
          <AddressPill label="Fystack" icon="lock" address={fystackAddress} />
        </div>

        {children}
      </div>
    </header>
  );
}
