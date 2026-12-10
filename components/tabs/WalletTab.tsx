"use client";

import { useState } from "react";
import { passkeyKit } from "@/lib/passkey";
import { CopyButton } from "../CopyButton";

type FystackInfo = {
  address: string;
  xlm: string;
  usdc: string | null;
};

export function WalletTab({
  passkeyAddress,
  onPasskeyAddress,
  fystack,
  onFystack,
}: {
  passkeyAddress: string;
  onPasskeyAddress: (address: string) => void;
  fystack: FystackInfo | null;
  onFystack: (info: FystackInfo) => void;
}) {
  const [username, setUsername] = useState("");
  const [passkeyStatus, setPasskeyStatus] = useState("");
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [fystackStatus, setFystackStatus] = useState("");
  const [fystackBusy, setFystackBusy] = useState(false);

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

  async function loadFystack() {
    try {
      setFystackBusy(true);
      setFystackStatus("Fetching Fystack wallet...");

      const response = await fetch("/api/fystack-balance", {
        cache: "no-store",
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not fetch balance.");
      }

      onFystack({
        address: result.address,
        xlm: result.balance,
        usdc: result.usdcBalance ?? null,
      });
      setFystackStatus("");
    } catch (error) {
      setFystackStatus(
        error instanceof Error ? error.message : "Balance fetch failed.",
      );
    } finally {
      setFystackBusy(false);
    }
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
            Fystack MPC Wallet
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Holds and moves USDC for escrow and QR payments. Keys are split
            across MPC nodes; no private key is ever exposed.
          </p>
        </div>

        {fystack && (
          <div className="space-y-3 rounded-lg bg-slate-800 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium">Deposit address</p>
              <CopyButton value={fystack.address} label="Fystack deposit address" />
            </div>
            <p className="break-all font-mono text-xs text-green-400">
              {fystack.address}
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div>
                <p className="text-xs text-slate-400">USDC</p>
                <p className="text-xl font-bold">
                  {fystack.usdc ?? "No trustline"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">XLM</p>
                <p className="text-xl font-bold">{fystack.xlm}</p>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={loadFystack}
            disabled={fystackBusy}
            className="rounded-lg bg-emerald-600 px-4 py-3 font-semibold transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {fystackBusy
              ? "Loading..."
              : fystack
                ? "Refresh balance"
                : "Load Fystack wallet"}
          </button>
          <a
            href="/fystack-connect"
            className="rounded-lg border border-slate-700 px-4 py-3 text-center font-semibold transition hover:bg-slate-800"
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
