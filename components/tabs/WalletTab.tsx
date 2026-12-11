"use client";

import { useState } from "react";
import { passkeyKit } from "@/lib/passkey";
import {
  fetchWalletBalance,
  FystackLoginRequiredError,
  loadFystackWallets,
  type FystackWallet,
  type WalletBalance,
} from "@/lib/fystack-wallets";
import { CopyButton, shortAddress } from "../CopyButton";
import {
  Alert,
  Button,
  Card,
  Field,
  focusRing,
  Icon,
  inputClass,
  insetClass,
  Pill,
  ProgressLine,
  Skeleton,
  type StatusTone,
  UpdatedAt,
} from "../ui";

const ACTIVE_WALLET_KEY = "passpay-active-fystack-wallet";

function readStoredWalletId() {
  try {
    return localStorage.getItem(ACTIVE_WALLET_KEY) ?? "";
  } catch {
    return "";
  }
}

function storeWalletId(id: string) {
  try {
    localStorage.setItem(ACTIVE_WALLET_KEY, id);
  } catch {
    // Storage can be unavailable (private mode); not critical.
  }
}

export function WalletTab({
  passkeyAddress,
  onPasskeyAddress,
  wallets,
  onWallets,
  activeWalletId,
  onActiveWalletId,
  balances,
  onBalances,
}: {
  passkeyAddress: string;
  onPasskeyAddress: (address: string) => void;
  wallets: FystackWallet[];
  onWallets: (wallets: FystackWallet[]) => void;
  activeWalletId: string;
  onActiveWalletId: (id: string) => void;
  balances: Record<string, WalletBalance>;
  onBalances: (balances: Record<string, WalletBalance>) => void;
}) {
  const [username, setUsername] = useState("");
  const [passkeyStatus, setPasskeyStatusText] = useState("");
  const [passkeyTone, setPasskeyTone] = useState<StatusTone>("info");
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [fystackStatus, setFystackStatusText] = useState("");
  const [fystackTone, setFystackTone] = useState<StatusTone>("info");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [fystackBusy, setFystackBusy] = useState(false);
  const [balancesAt, setBalancesAt] = useState<number | null>(null);

  const activeWallet = wallets.find((w) => w.id === activeWalletId);

  function setPasskeyStatus(text: string, tone: StatusTone = "info") {
    setPasskeyStatusText(text);
    setPasskeyTone(tone);
  }

  function setFystackStatus(text: string, tone: StatusTone = "info") {
    setFystackStatusText(text);
    setFystackTone(tone);
  }

  async function createWallet() {
    if (!username.trim()) {
      setPasskeyStatus("Please enter your name first.", "error");
      return;
    }

    try {
      setPasskeyBusy(true);
      setPasskeyStatus(
        "Creating your passkey... approve the Windows Hello / device prompt.",
      );

      // 1. Create a passkey and prepare the wallet deployment.
      const created = await passkeyKit.createWallet(
        "PassPay",
        username.trim(),
      );

      setPasskeyStatus("Deploying your wallet...");

      // 2. Send the signed transaction to our server (fee-sponsored).
      const response = await fetch("/api/passkey/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signedTx: created.signedTx }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error?.message || "Wallet deployment failed.",
        );
      }

      // 3. Confirm the deployment, then connect to the new wallet.
      await passkeyKit.confirmWalletCreation(created, result.hash);
      const wallet = await passkeyKit.connectWallet();

      onPasskeyAddress(wallet.contractId);
      try {
        localStorage.setItem("passpay-key-id", created.keyIdBase64);
      } catch {
        // Storage can be unavailable (private mode); not critical.
      }
      setPasskeyStatus("Your passkey wallet is ready.", "success");
    } catch (error) {
      console.error(error);
      setPasskeyStatus(
        error instanceof Error ? error.message : "Something went wrong.",
        "error",
      );
    } finally {
      setPasskeyBusy(false);
    }
  }

  async function signIn() {
    try {
      setPasskeyBusy(true);
      setPasskeyStatus(
        "Signing in... approve the Windows Hello / device prompt.",
      );

      // connectWallet verifies the passkey against the derived wallet.
      const wallet = await passkeyKit.connectWallet();

      onPasskeyAddress(wallet.contractId);
      setPasskeyStatus("Signed in with your passkey.", "success");
    } catch (error) {
      console.error(error);
      setPasskeyStatus(
        error instanceof Error ? error.message : "Could not sign in.",
        "error",
      );
    } finally {
      setPasskeyBusy(false);
    }
  }

  async function loadWallets() {
    setFystackBusy(true);
    setNeedsLogin(false);
    setFystackStatus("Loading your Fystack wallets...");

    try {
      const list = await loadFystackWallets();
      onWallets(list);

      if (list.length === 0) {
        setFystackStatus("No ready Stellar wallets found in your Fystack workspace.", "warning");
        return;
      }

      // Keep the previous choice if it still exists, else use the first.
      const stored = readStoredWalletId();
      const current = activeWalletId || stored;
      const nextActive = list.some((w) => w.id === current)
        ? current
        : list[0].id;
      onActiveWalletId(nextActive);

      // Balances are read-only lookups; one failure should not hide others.
      const results = await Promise.allSettled(
        list.map((w) => fetchWalletBalance(w.address)),
      );
      const next: Record<string, WalletBalance> = {};
      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          next[list[index].address] = result.value;
        }
      });
      onBalances(next);
      setBalancesAt(Date.now());

      const failed = results.filter((r) => r.status === "rejected").length;
      if (failed) {
        setFystackStatus(
          `Loaded ${list.length} wallet(s), but ${failed} balance(s) could not be read. Try refreshing.`,
          "warning",
        );
      } else {
        setFystackStatus(`Loaded ${list.length} wallet(s) and their balances.`, "success");
      }
    } catch (error) {
      if (error instanceof FystackLoginRequiredError) {
        setNeedsLogin(true);
        setFystackStatus(error.message);
      } else {
        setFystackStatus(
          error instanceof Error ? error.message : "Could not load wallets.",
          "error",
        );
      }
    } finally {
      setFystackBusy(false);
    }
  }

  function selectWallet(id: string) {
    onActiveWalletId(id);
    storeWalletId(id);
  }

  const activeBalance = activeWallet ? balances[activeWallet.address] : undefined;

  return (
    <div className="space-y-5">
      {passkeyAddress ? (
        /* Smart wallet (signed in) */
        <Card
          id="passkey"
          icon="fingerprint"
          title="Smart Wallet"
          description="Your passkey controls this Stellar smart wallet. No seed phrase to lose."
          action={
            <Pill tone="emerald" dot>
              Connected
            </Pill>
          }
        >
          <div className={`${insetClass} space-y-3 p-4`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] text-slate-500">Contract address</span>
              <CopyButton value={passkeyAddress} label="passkey wallet address" />
            </div>
            <p className="break-all font-mono text-[13px] leading-relaxed text-slate-100">
              {passkeyAddress}
            </p>
            <div className="flex flex-wrap gap-2 border-t border-line pt-3">
              <Pill tone="indigo" dot>
                Signer · Passkey (WebAuthn)
              </Pill>
              <Pill tone="muted">Fees sponsored</Pill>
            </div>
          </div>

          <Button variant="secondary" icon="refresh" onClick={signIn} loading={passkeyBusy} className="w-full">
            Reconnect with Passkey
          </Button>

          <ProgressLine text={passkeyStatus} busy={passkeyBusy} tone={passkeyTone} />
        </Card>
      ) : (
        /* Hero biometric sign-in */
        <section
          aria-labelledby="passkey-heading"
          className="card-shadow relative overflow-hidden rounded-2xl border border-line bg-surface p-6 sm:p-7"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-48 w-80 -translate-x-1/2 rounded-full bg-indigo-500/20 blur-3xl"
          />
          <div className="relative space-y-6">
            <div className="flex flex-col items-center text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/12 text-indigo-300 ring-1 ring-inset ring-indigo-400/25">
                <Icon name="fingerprint" className="h-7 w-7" />
              </span>
              <h2 id="passkey-heading" className="mt-4 text-xl font-semibold tracking-tight text-balance text-white">
                Sign in with your fingerprint
              </h2>
              <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-slate-400">
                Windows Hello, Face ID or fingerprint. No seed phrase, no extension, no XLM needed upfront.
              </p>
            </div>

            <Field id="passkey-name" label="Your name" hint="Used to label the passkey on this device.">
              <input
                id="passkey-name"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="name"
                placeholder="e.g. Linh Nguyen"
                className={inputClass}
              />
            </Field>

            <div className="space-y-2.5">
              <Button size="lg" icon="fingerprint" onClick={createWallet} loading={passkeyBusy} className="w-full">
                Create Passkey Wallet
              </Button>
              <Button
                variant="secondary"
                size="lg"
                icon="key"
                onClick={signIn}
                disabled={passkeyBusy}
                className="w-full bg-transparent"
              >
                Sign In with Passkey
              </Button>
            </div>

            <ProgressLine text={passkeyStatus} busy={passkeyBusy} tone={passkeyTone} />
          </div>
        </section>
      )}

      {/* Fystack MPC custody */}
      <Card
        id="fystack"
        icon="lock"
        title="Fystack MPC Custody"
        description="Holds and moves USDC for escrow and QR payments. Keys are split across MPC nodes; no private key is ever exposed."
        action={
          wallets.length > 0 ? (
            <Pill tone="emerald" dot>
              MPC signer ready
            </Pill>
          ) : undefined
        }
      >
        {needsLogin && (
          <Alert tone="warning">
            <p>
              You are not logged in to Fystack.{" "}
              <a href="/fystack-connect" className="font-semibold underline underline-offset-2">
                Log in
              </a>{" "}
              and then load your wallets.
            </p>
          </Alert>
        )}

        {/* Active wallet balance */}
        {activeWallet && (
          <div className={`${insetClass} p-4`}>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[12px] text-slate-500">{activeWallet.name} · balance</span>
              <CopyButton value={activeWallet.address} label="Fystack deposit address" />
            </div>
            <p className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-[2rem] font-semibold leading-none tracking-tight text-white">
                {activeBalance ? (
                  activeBalance.usdc !== null ? (
                    Number(activeBalance.usdc).toLocaleString(undefined, { maximumFractionDigits: 4 })
                  ) : (
                    "0"
                  )
                ) : fystackBusy ? (
                  <Skeleton className="inline-block h-8 w-28 align-middle" />
                ) : (
                  "—"
                )}
              </span>
              <span className="text-sm font-medium text-slate-400">USDC</span>
            </p>
            <p className="mt-1.5 font-mono text-[12px] text-slate-500">
              {activeBalance
                ? activeBalance.activated
                  ? `${Number(activeBalance.xlm).toLocaleString(undefined, { maximumFractionDigits: 2 })} XLM for fees`
                  : "Account not activated"
                : ""}
            </p>
            <p className="mt-3 break-all border-t border-line pt-3 font-mono text-[12px] leading-relaxed text-slate-300">
              {activeWallet.address}
            </p>
          </div>
        )}

        {fystackBusy && wallets.length === 0 && (
          <div className="space-y-2" aria-hidden="true">
            {[0, 1].map((row) => (
              <div key={row} className={`${insetClass} flex items-center gap-3 p-3`}>
                <Skeleton className="h-4 w-4 rounded-full" />
                <span className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3 w-20" />
                </span>
                <Skeleton className="h-3.5 w-20" />
              </div>
            ))}
          </div>
        )}

        {wallets.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="mb-2 text-[13px] font-medium text-slate-300">Active wallet</legend>
            {wallets.map((wallet) => {
              const balance = balances[wallet.address];
              const selected = wallet.id === activeWalletId;
              return (
                <label
                  key={wallet.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-400 ${
                    selected
                      ? "border-indigo-400/50 bg-indigo-500/[0.08]"
                      : "border-line bg-raised hover:border-line-strong"
                  }`}
                >
                  <input
                    type="radio"
                    name="active-fystack-wallet"
                    value={wallet.id}
                    checked={selected}
                    onChange={() => selectWallet(wallet.id)}
                    className="h-4 w-4 accent-indigo-500"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-white">{wallet.name}</span>
                    <span className="block font-mono text-xs text-slate-400" title={wallet.address}>
                      {shortAddress(wallet.address)}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-mono text-[13px] font-medium text-white">
                      {balance ? (
                        balance.usdc !== null ? (
                          `${Number(balance.usdc).toLocaleString(undefined, { maximumFractionDigits: 4 })} USDC`
                        ) : (
                          "No USDC"
                        )
                      ) : fystackBusy ? (
                        <Skeleton className="ml-auto h-4 w-20" />
                      ) : (
                        "—"
                      )}
                    </span>
                    <span className="block font-mono text-[11px] text-slate-500">
                      {balance
                        ? balance.activated
                          ? `${Number(balance.xlm).toLocaleString(undefined, { maximumFractionDigits: 2 })} XLM`
                          : "Not activated"
                        : ""}
                    </span>
                  </span>
                </label>
              );
            })}
            <UpdatedAt at={balancesAt} label="Balances updated" />
          </fieldset>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Button icon={wallets.length ? "refresh" : "wallet"} onClick={loadWallets} loading={fystackBusy}>
            {wallets.length ? "Refresh balances" : "Load my Fystack wallets"}
          </Button>
          <a
            href="/fystack-connect"
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line-strong px-4 text-sm font-medium text-slate-100 transition-all duration-150 hover:border-indigo-400/50 hover:bg-indigo-500/10 active:scale-[0.98] ${focusRing}`}
          >
            Log in to Fystack
          </a>
        </div>

        <ProgressLine
          text={needsLogin ? "" : fystackStatus}
          busy={fystackBusy}
          tone={fystackTone}
        />
      </Card>
    </div>
  );
}
