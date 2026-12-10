"use client";

import Link from "next/link";
import { useState } from "react";

type Wallet = {
  id?: string;
  name?: string;
  address?: string;
  chain?: string;
};

export default function FystackConnectPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [selectedWalletId, setSelectedWalletId] = useState("");
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function connect(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setWallets([]);

    try {
      const login = await fetch("/api/fystack/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const loginData = await login.json();

      if (!login.ok) {
        throw new Error(loginData.error || "Fystack login failed.");
      }

      setPassword("");

      const walletResponse = await fetch("/api/fystack/wallets", {
        cache: "no-store",
      });
      const walletData = await walletResponse.json();

      if (!walletResponse.ok) {
        throw new Error(walletData.error || "Could not load wallets.");
      }

      const items = Array.isArray(walletData)
        ? walletData
        : walletData.data?.wallets ?? walletData.wallets ?? walletData.data ?? [];

      if (!Array.isArray(items)) {
        throw new Error("Unexpected wallet response from Fystack.");
      }

      setWallets(items);
      setSelectedWalletId(items.find((wallet: Wallet) => wallet.id)?.id ?? "");
      setMessage(`Connected. Found ${items.length} wallet(s).`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Connection failed.");
    } finally {
      setLoading(false);
    }
  }

  async function sendPayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const selectedWallet = wallets.find(
      (wallet) => wallet.id === selectedWalletId
    );

    if (!selectedWallet) {
      setMessage("Select a valid Fystack wallet first.");
      return;
    }

    const confirmation = window.confirm(
      `Send ${amount} XLM from ${selectedWallet.name ?? "selected wallet"} to ${recipient}?`
    );

    if (!confirmation) return;

    setLoading(true);
    setMessage("Submitting payment through Fystack MPC...");

    try {
      const response = await fetch("/api/fystack/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_id: selectedWalletId,
          to: recipient.trim(),
          amount: amount.trim(),
          memo: memo.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Payment failed.");
      }

      if (data.request) {
        setMessage("Payment submitted for workspace approval.");
      } else if (data.transaction) {
        setMessage(
          `Payment submitted successfully. Transaction: ${JSON.stringify(data.transaction)}`
        );
      } else {
        setMessage(`Fystack response: ${JSON.stringify(data)}`);
      }

      setRecipient("");
      setAmount("");
      setMemo("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Payment failed.");
    } finally {
      setLoading(false);
    }
  }
  async function addUsdcTrustline() {
    const selectedWallet = wallets.find(
      (wallet) => wallet.id === selectedWalletId
    );

    if (!selectedWallet) {
      setMessage("Select a valid Fystack wallet first.");
      return;
    }

    const confirmation = window.confirm(
      `Add the Stellar USDC trustline to ${selectedWallet.name ?? "selected wallet"} (${selectedWallet.address})?`
    );

    if (!confirmation) return;

    setLoading(true);
    setMessage("Submitting USDC trustline transaction through Fystack MPC...");

    try {
      const response = await fetch("/api/fystack/trustline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet_id: selectedWalletId }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not add USDC trustline.");
      }

      setMessage(
        `USDC trustline transaction submitted. Response: ${JSON.stringify(data)}`
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Trustline setup failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-xl space-y-8 bg-slate-950 px-4 py-8 text-slate-100 sm:p-8">
      <Link href="/" className="inline-block text-sm text-blue-400 underline">
        ← Back to PassPay
      </Link>
      <section>
        <h1 className="mb-2 text-2xl font-semibold">Connect Fystack</h1>
        <p className="mb-6 text-sm text-slate-400">
          Connect your self-hosted Fystack testnet account.
        </p>

        <form onSubmit={connect} className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-200">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-200">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="min-h-12 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
          >
            {loading ? "Connecting..." : "Connect wallet"}
          </button>
        </form>
      </section>

      {wallets.length > 0 && (
        <>
          <section>
            <h2 className="mb-3 text-lg font-semibold">Your Fystack wallets</h2>
            <ul className="space-y-3">
              {wallets.map((wallet, index) => (
                <li key={wallet.id ?? index} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-sm">
                  <p className="font-medium">{wallet.name ?? "Wallet"}</p>
                  <p className="break-all text-slate-400">
                    {wallet.address ?? "Address not provided"}
                  </p>
                  <p className="text-slate-400">
                    {wallet.chain ?? "Chain not specified"}
                  </p>
                  {wallet.id && (
                    <p className="mt-1 break-all text-slate-400">
                      ID: {wallet.id}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="border-t border-slate-800 pt-6">
            <h2 className="mb-2 text-lg font-semibold">USDC Trustline</h2>
            <p className="mb-4 text-sm text-slate-400">
              Enable your selected Stellar wallet to receive Testnet USDC.
            </p>

            <button
              type="button"
              onClick={addUsdcTrustline}
              disabled={loading || !selectedWalletId}
              className="min-h-12 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {loading ? "Processing..." : "Add USDC trustline"}
            </button>
          </section>

          <section className="border-t border-slate-800 pt-6">
            <h2 className="mb-4 text-lg font-semibold">Send XLM</h2>

            <form onSubmit={sendPayment} className="space-y-4">
              <div>
                <label htmlFor="wallet" className="mb-1.5 block text-sm font-medium text-slate-200">
                  Pay from
                </label>
                <select
                  id="wallet"
                  required
                  value={selectedWalletId}
                  onChange={(event) => setSelectedWalletId(event.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
                >
                  <option value="">Select a wallet</option>
                  {wallets.filter((wallet) => wallet.id).map((wallet) => (
                    <option key={wallet.id} value={wallet.id}>
                      {wallet.name ?? wallet.id} — {wallet.address ?? "No address"}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="recipient" className="mb-1.5 block text-sm font-medium text-slate-200">
                  Recipient Stellar address
                </label>
                <input
                  id="recipient"
                  required
                  value={recipient}
                  onChange={(event) => setRecipient(event.target.value)}
                  placeholder="G..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label htmlFor="amount" className="mb-1.5 block text-sm font-medium text-slate-200">
                  Amount (XLM)
                </label>
                <input
                  id="amount"
                  type="number"
                  min="0.0000001"
                  step="0.0000001"
                  required
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="0.1"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label htmlFor="memo" className="mb-1.5 block text-sm font-medium text-slate-200">
                  Memo (optional)
                </label>
                <input
                  id="memo"
                  value={memo}
                  onChange={(event) => setMemo(event.target.value)}
                  maxLength={28}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !selectedWalletId}
                className="min-h-12 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
              >
                {loading ? "Processing..." : "Review and send XLM"}
              </button>
            </form>
          </section>
        </>
      )}

      {message && (
        <p role="status" className="break-words rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-200">
          {message}
        </p>
      )}
    </main>
  );
}
