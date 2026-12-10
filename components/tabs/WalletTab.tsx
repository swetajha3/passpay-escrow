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
  const [passkeyStatus, setPasskeyStatus] = useState("");
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [fystackStatus, setFystackStatus] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [fystackBusy, setFystackBusy] = useState(false);

  const activeWallet = wallets.find((w) => w.id === activeWalletId);

  async function createWallet() {
    if (!username.trim()) {
      setPasskeyStatus("Please enter your name first.");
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
      setPasskeyStatus("Your wallet is ready!");
    } catch (error) {
      console.error(error);
      setPasskeyStatus(
        error instanceof Error ? error.message : "Something went wrong.",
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
      setPasskeyStatus("Signed in with your passkey.");
    } catch (error) {
      console.error(error);
      setPasskeyStatus(
        error instanceof Error ? error.message : "Could not sign in.",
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
        setFystackStatus("No ready Stellar wallets found in your Fystack workspace.");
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

      const failed = results.filter((r) => r.status === "rejected").length;
      setFystackStatus(
        failed
          ? `Loaded ${list.length} wallet(s); ${failed} balance(s) could not be read.`
          : "",
      );
    } catch (error) {
      if (error instanceof FystackLoginRequiredError) {
        setNeedsLogin(true);
        setFystackStatus(error.message);
      } else {
        setFystackStatus(
          error instanceof Error ? error.message : "Could not load wallets.",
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

  return (
    <div className="space-y-6">
      {/* Passkey smart wallet */}
      <section
        aria-labelledby="passkey-heading"
        className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5"
      >
        <div>
          <h2 id="passkey-heading" className="text-lg font-semibold">
            Passkey Wallet
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Seedless sign-in with Windows Hello, Face ID or fingerprint. No
            seed phrase, no extension, no XLM needed upfront.
          </p>
        </div>

        {passkeyAddress ? (
          <div className="rounded-lg bg-slate-800 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium">Smart wallet (contract)</p>
              <CopyButton value={passkeyAddress} label="passkey wallet address" />
            </div>
            <p className="mt-2 break-all font-mono text-xs text-green-400">
              {passkeyAddress}
            </p>
          </div>
        ) : (
          <div>
            <label htmlFor="passkey-name" className="mb-2 block text-sm font-medium">
              Your name (for a new wallet)
            </label>
            <input
              id="passkey-name"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your name"
              autoComplete="name"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={createWallet}
            disabled={passkeyBusy || !!passkeyAddress}
            className="rounded-lg bg-blue-600 px-4 py-3 font-semibold transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {passkeyBusy ? "Please wait..." : "Create Passkey Wallet"}
          </button>
          <button
            type="button"
            onClick={signIn}
            disabled={passkeyBusy}
            className="rounded-lg border border-slate-700 px-4 py-3 font-semibold transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Sign In with Passkey
          </button>
        </div>

        {passkeyStatus && (
          <p role="status" className="text-sm text-slate-300">
            {passkeyStatus}
          </p>
        )}
      </section>

      {/* Fystack MPC custody */}
      <section
        aria-labelledby="fystack-heading"
        className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5"
      >
        <div>
          <h2 id="fystack-heading" className="text-lg font-semibold">
            Fystack MPC Wallets
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Hold and move USDC for escrow and QR payments. Keys are split
            across MPC nodes; no private key is ever exposed. The active
            wallet is shown in the top bar.
          </p>
        </div>

        {wallets.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">Active wallet</legend>
            {wallets.map((wallet) => {
              const balance = balances[wallet.address];
              const selected = wallet.id === activeWalletId;
              return (
                <label
                  key={wallet.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition ${
                    selected
                      ? "border-blue-500 bg-blue-500/10"
                      : "border-slate-700 hover:bg-slate-800"
                  }`}
                >
                  <input
                    type="radio"
                    name="active-fystack-wallet"
                    value={wallet.id}
                    checked={selected}
                    onChange={() => selectWallet(wallet.id)}
                    className="mt-1"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{wallet.name}</span>
                    <span
                      className="block font-mono text-xs text-slate-400"
                      title={wallet.address}
                    >
                      {shortAddress(wallet.address)}
                    </span>
                  </span>
                  <span className="text-right text-xs">
                    <span className="block font-semibold text-white">
                      {balance
                        ? balance.usdc !== null
                          ? `${balance.usdc} USDC`
                          : "No USDC trustline"
                        : "…"}
                    </span>
                    <span className="block text-slate-400">
                      {balance
                        ? balance.activated
                          ? `${balance.xlm} XLM`
                          : "Not activated"
                        : ""}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>
        )}

        {activeWallet && (
          <div className="space-y-2 rounded-lg bg-slate-800 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium">
                Deposit address · {activeWallet.name}
              </p>
              <CopyButton
                value={activeWallet.address}
                label="Fystack deposit address"
              />
            </div>
            <p className="break-all font-mono text-xs text-green-400">
              {activeWallet.address}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={loadWallets}
            disabled={fystackBusy}
            className="rounded-lg bg-emerald-600 px-4 py-3 font-semibold transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {fystackBusy
              ? "Loading..."
              : wallets.length
                ? "Refresh wallets & balances"
                : "Load my Fystack wallets"}
          </button>
          <a
            href="/fystack-connect"
            className={`rounded-lg border px-4 py-3 text-center font-semibold transition hover:bg-slate-800 ${
              needsLogin ? "border-amber-500 text-amber-300" : "border-slate-700"
            }`}
          >
            Log in to Fystack
          </a>
        </div>

        {fystackStatus && (
          <p role="status" className="text-sm text-slate-300">
            {fystackStatus}
          </p>
        )}
      </section>
    </div>
  );
}
