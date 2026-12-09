
"use client";

import { useState } from "react";
import { passkeyKit } from "@/lib/passkey";

export default function Home() {
  const [username, setUsername] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [walletAddress, setWalletAddress] = useState("");
  const [fystackAddress, setFystackAddress] = useState("");
const [fystackBalance, setFystackBalance] = useState("");

async function fetchFystackBalance() {
  try {
    setStatus("Fetching Fystack wallet balance...");

    const response = await fetch("/api/fystack-balance");
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Could not fetch balance.");
    }

    setFystackAddress(result.address);
    setFystackBalance(result.balance);
    setStatus("Fystack balance updated!");
  } catch (error) {
    setStatus(
      error instanceof Error ? error.message : "Balance fetch failed."
    );
  }
}

  async function reconnectWallet() {
  try {
    setLoading(true);
    setStatus("Reconnecting to your wallet...");

    const wallet = await passkeyKit.connectWallet();

    setWalletAddress(wallet.contractId);
    setStatus("Wallet reconnected successfully!");
  } catch (error) {
    console.error(error);
    setStatus(
      error instanceof Error ? error.message : "Could not reconnect wallet."
    );
  } finally {
    setLoading(false);
  }
}

  async function createWallet() {
    if (!username.trim()) {
      setStatus("Please enter your name first.");
      return;
    }

    try {
      setLoading(true);
      setStatus("Creating your passkey...");

      // 1. Create a passkey and prepare the wallet deployment.
      const created = await passkeyKit.createWallet(
        "PassPay",
        username.trim()
      );

      setStatus("Deploying your wallet...");

      // 2. Send the signed transaction to our server.
      const response = await fetch("/api/wallet", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          signedTx: created.signedTx,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Wallet deployment failed.");
      }

      // 3. Confirm that the wallet was deployed successfully.
      await passkeyKit.confirmWalletCreation(created, result.hash);

      // 4. Connect to the newly created wallet.
      const wallet = await passkeyKit.connectWallet();

      setWalletAddress(wallet.contractId);
      localStorage.setItem("passpay-key-id", created.keyIdBase64);
      setStatus("Your wallet is ready!");
    } catch (error) {
      console.error(error);

      setStatus(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 text-white">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-xl">
        <h1 className="text-3xl font-bold tracking-tight">
          PassPay
        </h1>

        <p className="mt-2 text-slate-400">
          Cross-border payments, protected by escrow.
        </p>

        <div className="mt-10">
          <label className="mb-2 block text-sm font-medium">
            Your name
          </label>

          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Enter your name"
            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
          />

          <button
            onClick={createWallet}
            disabled={loading}
            className="mt-5 w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Please wait..." : "Create Passkey Wallet"}
          </button>
          <button
  onClick={reconnectWallet}
  disabled={loading}
  className="mt-3 w-full rounded-lg border border-slate-700 px-4 py-3 font-semibold transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
>
  Reconnect Existing Wallet
</button>
<button
  onClick={fetchFystackBalance}
  disabled={loading}
  className="mt-3 w-full rounded-lg bg-emerald-600 px-4 py-3 font-semibold transition hover:bg-emerald-500 disabled:opacity-50"
>
  Fetch Fystack Balance
</button>

          {status && (
            <p className="mt-5 text-sm text-slate-300">
              {status}
            </p>
          )}

          {fystackAddress && (
  <div className="mt-5 break-all rounded-lg bg-slate-800 p-4">
    <p className="mb-2 text-sm font-semibold">
      Fystack Stellar Wallet
    </p>

    <p className="text-xs text-green-400">
      {fystackAddress}
    </p>

    <p className="mt-4 text-sm text-slate-400">
      Available Balance
    </p>

    <p className="mt-1 text-2xl font-bold text-white">
      {fystackBalance} XLM
    </p>
  </div>
)}

          {walletAddress && (
            <div className="mt-5 break-all rounded-lg bg-slate-800 p-4">
              <p className="mb-2 text-sm font-semibold">
                Your Stellar Wallet Address
              </p>
              <p className="text-xs text-green-400">
                {walletAddress}
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
