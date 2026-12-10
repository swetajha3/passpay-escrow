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
  inputClass,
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
      setPasskeyStatus("Your passkey wallet is ready. Its address is shown above.", "success");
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

  const steps = [
    { title: "Sign in", text: "passkey, no seed phrase" },
    { title: "Protect", text: "USDC waits in escrow" },
    { title: "Spend", text: "pay a local QR" },
  ];

  return (
    <div className="space-y-10">
      {/* How it works */}
      <ol
        className="flex flex-wrap gap-x-8 gap-y-2 text-[13px] text-slate-400"
        aria-label="How PassPay works"
      >
        {steps.map((step, index) => (
          <li key={step.title} className="flex items-baseline gap-2">
            <span className="tabular text-[11px] text-slate-500">{index + 1}</span>
            <span>
              <span className="text-slate-200">{step.title}</span> · {step.text}
            </span>
          </li>
        ))}
      </ol>

      {/* Passkey smart wallet */}
      <Card
        id="passkey"
        icon="key"
        title="Passkey Wallet"
        description="Seedless sign-in with Windows Hello, Face ID or fingerprint. No seed phrase, no extension, no XLM needed upfront."
        action={
          passkeyAddress ? (
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
              Connected
            </span>
          ) : undefined
        }
      >
        {passkeyAddress ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-200">Smart wallet address</p>
              <CopyButton value={passkeyAddress} label="passkey wallet address" />
            </div>
            <p className="mt-2 break-all font-mono text-xs text-emerald-300">
              {passkeyAddress}
            </p>
          </div>
        ) : (
          <Field id="passkey-name" label="Your name" hint="Used to label the passkey on this device.">
            <input
              id="passkey-name"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="name"
              className={inputClass}
            />
          </Field>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {!passkeyAddress && (
            <Button onClick={createWallet} loading={passkeyBusy}>
              Create Passkey Wallet
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={signIn}
            disabled={passkeyBusy}
            className={passkeyAddress ? "sm:col-span-2" : ""}
          >
            {passkeyAddress ? "Reconnect with Passkey" : "Sign In with Passkey"}
          </Button>
        </div>

        <ProgressLine text={passkeyStatus} busy={passkeyBusy} tone={passkeyTone} />
      </Card>

      {/* Fystack MPC custody */}
      <Card
        id="fystack"
        icon="lock"
        title="Fystack MPC Wallets"
        description="Hold and move USDC for escrow and QR payments. Keys are split across MPC nodes, so no private key is ever exposed. The active wallet is shown in the menu under Wallets."
      >
        {needsLogin && (
          <Alert tone="warning">
            <p>
              You are not logged in to Fystack.{" "}
              <a href="/fystack-connect" className="font-semibold underline">
                Log in
              </a>{" "}
              and then load your wallets.
            </p>
          </Alert>
        )}

        {fystackBusy && wallets.length === 0 && (
          <div className="space-y-2" aria-hidden="true">
            {[0, 1].map((row) => (
              <div
                key={row}
                className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3"
              >
                <Skeleton className="h-4 w-4 rounded-full" />
                <span className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3 w-20" />
                </span>
                <span className="space-y-2">
                  <Skeleton className="ml-auto h-3.5 w-20" />
                  <Skeleton className="ml-auto h-3 w-12" />
                </span>
              </div>
            ))}
          </div>
        )}

        {wallets.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium text-slate-200">Active wallet</legend>
            {wallets.map((wallet) => {
              const balance = balances[wallet.address];
              const selected = wallet.id === activeWalletId;
              return (
                <label
                  key={wallet.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blue-400 ${
                    selected
                      ? "border-blue-500/70 bg-blue-500/10"
                      : "border-slate-800 bg-slate-950/40 hover:border-slate-700"
                  }`}
                >
                  <input
                    type="radio"
                    name="active-fystack-wallet"
                    value={wallet.id}
                    checked={selected}
                    onChange={() => selectWallet(wallet.id)}
                    className="h-4 w-4 accent-blue-500"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-white">
                      {wallet.name}
                    </span>
                    <span
                      className="block font-mono text-xs text-slate-400"
                      title={wallet.address}
                    >
                      {shortAddress(wallet.address)}
                    </span>
                  </span>
                  <span className="tabular text-right">
                    <span className="tabular block text-[13px] font-medium text-white">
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
                    <span className="block text-xs text-slate-500">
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

        {activeWallet && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-200">
                Deposit address · {activeWallet.name}
              </p>
              <CopyButton value={activeWallet.address} label="Fystack deposit address" />
            </div>
            <p className="mt-2 break-all font-mono text-xs text-emerald-300">
              {activeWallet.address}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Button variant="success" onClick={loadWallets} loading={fystackBusy}>
            {wallets.length ? "Refresh wallets & balances" : "Load my Fystack wallets"}
          </Button>
          <a
            href="/fystack-connect"
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-800 px-4 py-2 text-[13px] font-medium text-slate-100 transition hover:border-slate-700 hover:bg-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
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
