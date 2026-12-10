"use client";

import { CopyButton, shortAddress } from "./CopyButton";

function AddressPill({
  label,
  address,
}: {
  label: string;
  address: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-lg bg-slate-800 px-3 py-2">
      <span className="text-xs text-slate-400">{label}</span>
      {address ? (
        <>
          <span
            className="truncate font-mono text-xs text-green-400"
            title={address}
          >
            {shortAddress(address)}
          </span>
          <CopyButton value={address} label={`${label} address`} />
        </>
      ) : (
        <span className="text-xs text-slate-500">Not connected</span>
      )}
    </div>
  );
}

export function TopBar({
  passkeyAddress,
  fystackAddress,
}: {
  passkeyAddress: string;
  fystackAddress: string;
}) {
  return (
    <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold tracking-tight text-white">
            PassPay
          </h1>
          <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            Stellar Testnet / Sandbox
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <AddressPill label="Passkey" address={passkeyAddress} />
          <AddressPill label="Fystack" address={fystackAddress} />
        </div>
      </div>
    </header>
  );
}
