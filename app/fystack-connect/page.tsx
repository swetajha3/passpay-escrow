"use client";

import Link from "next/link";
import { useState } from "react";
import { useConfirm } from "@/components/ConfirmDialog";
import { PageShell } from "@/components/PageShell";
import { Alert } from "@/components/ui";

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
  const [tone, setTone] = useState<"info" | "success" | "error">("info");

  // One status line; the tone decides how it looks (and errors are announced).
  function say(nextTone: "info" | "success" | "error", text: string) {
    setTone(nextTone);
    setMessage(text);
  }
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { confirm, confirmDialog } = useConfirm();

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
      setShowPassword(false);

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
      say("success", `Connected. Found ${items.length} wallet(s).`);
    } catch (error) {
      say("error", error instanceof Error ? error.message : "Connection failed.");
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
      say("error", "Select a valid Fystack wallet first.");
      return;
    }

    const confirmation = await confirm({
      title: "Send XLM?",
      message: "Fystack will sign and submit this payment from your MPC wallet. It cannot be undone.",
      rows: [
        { label: "Amount", value: `${amount} XLM` },
        { label: "From", value: selectedWallet.name ?? "Selected wallet" },
        { label: "To", value: recipient.trim(), mono: true },
        ...(memo.trim() ? [{ label: "Memo", value: memo.trim() }] : []),
        { label: "Network", value: "Stellar Testnet" },
      ],
      confirmLabel: "Send XLM",
      tone: "money",
    });

    if (!confirmation) return;

    setLoading(true);
    say("info", "Submitting payment through Fystack MPC...");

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
        say("info", "Payment submitted for workspace approval.");
      } else if (data.transaction) {
        say(
          "success",
          `Payment submitted successfully. Transaction: ${JSON.stringify(data.transaction)}`
        );
      } else {
        say("info", `Fystack response: ${JSON.stringify(data)}`);
      }

      setRecipient("");
      setAmount("");
      setMemo("");
    } catch (error) {
      say("error", error instanceof Error ? error.message : "Payment failed.");
    } finally {
      setLoading(false);
    }
  }
  async function addUsdcTrustline() {
    const selectedWallet = wallets.find(
      (wallet) => wallet.id === selectedWalletId
    );

    if (!selectedWallet) {
      say("error", "Select a valid Fystack wallet first.");
      return;
    }

    const confirmation = await confirm({
      title: "Add the USDC trustline?",
      message: "This lets the wallet hold Testnet USDC. Fystack signs and submits it from your MPC wallet.",
      rows: [
        { label: "Wallet", value: selectedWallet.name ?? "Selected wallet" },
        { label: "Address", value: selectedWallet.address ?? "Not provided", mono: true },
        { label: "Network", value: "Stellar Testnet" },
      ],
      confirmLabel: "Add trustline",
    });

    if (!confirmation) return;

    setLoading(true);
    say("info", "Submitting USDC trustline transaction through Fystack MPC...");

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

      say(
        "success",
        `USDC trustline transaction submitted. Response: ${JSON.stringify(data)}`
      );
    } catch (error) {
      say(
        "error",
        error instanceof Error ? error.message : "Trustline setup failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <PageShell>
    <div className="mx-auto max-w-xl space-y-8">
      <Link href="/" className="inline-block text-sm text-purple-400 underline underline-offset-2 transition hover:text-purple-300">
        ← Back to PassPay
      </Link>
      <section>
        <h1 className="mb-2 text-lg font-medium text-white">Connect Fystack</h1>
        <p className="mb-6 text-sm text-slate-400">
          Connect your self-hosted Fystack testnet account.
        </p>

        <form onSubmit={connect} className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-2 block text-[13px] text-slate-300">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-transparent px-3 py-2.5 text-[13px] text-white placeholder:text-slate-500 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/30"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-[13px] text-slate-300">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-lg border border-slate-800 bg-transparent py-2.5 pl-3 pr-20 text-[13px] text-white placeholder:text-slate-500 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/30"
              />
              <button
                type="button"
                onClick={() => setShowPassword((shown) => !shown)}
                aria-controls="password"
                aria-pressed={showPassword}
                className="absolute inset-y-1.5 right-1.5 rounded-lg px-3 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400"
              >
                {showPassword ? "Hide" : "Show"}
                <span className="sr-only"> password</span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="min-h-10 rounded-lg bg-purple-600 px-4 py-2 text-[13px] font-medium text-on-accent transition hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Connecting..." : "Connect wallet"}
          </button>
        </form>
      </section>

      {wallets.length > 0 && (
        <>
          <section>
            <h2 className="mb-3 text-[15px] font-medium text-white">Your Fystack wallets</h2>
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
            <h2 className="mb-2 text-[15px] font-medium text-white">USDC Trustline</h2>
            <p className="mb-4 text-sm text-slate-400">
              Enable your selected Stellar wallet to receive Testnet USDC.
            </p>

            <button
              type="button"
              onClick={addUsdcTrustline}
              disabled={loading || !selectedWalletId}
              className="min-h-10 rounded-lg bg-emerald-600 px-4 py-2 text-[13px] font-medium text-on-accent transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Processing..." : "Add USDC trustline"}
            </button>
          </section>

          <section className="border-t border-slate-800 pt-6">
            <h2 className="mb-4 text-[15px] font-medium text-white">Send XLM</h2>

            <form onSubmit={sendPayment} className="space-y-4">
              <div>
                <label htmlFor="wallet" className="mb-2 block text-[13px] text-slate-300">
                  Pay from
                </label>
                <select
                  id="wallet"
                  required
                  value={selectedWalletId}
                  onChange={(event) => setSelectedWalletId(event.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-transparent px-3 py-2.5 text-[13px] text-white placeholder:text-slate-500 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/30"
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
                <label htmlFor="recipient" className="mb-2 block text-[13px] text-slate-300">
                  Recipient Stellar address
                </label>
                <input
                  id="recipient"
                  required
                  spellCheck={false}
                  aria-describedby="recipient-hint"
                  value={recipient}
                  onChange={(event) => setRecipient(event.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-3 font-mono text-xs text-white outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/30"
                />
                <p id="recipient-hint" className="mt-1 text-xs text-slate-500">
                  Starts with G, 56 characters.
                </p>
              </div>

              <div>
                <label htmlFor="amount" className="mb-2 block text-[13px] text-slate-300">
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
                  className="w-full rounded-lg border border-slate-800 bg-transparent px-3 py-2.5 text-[13px] text-white placeholder:text-slate-500 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/30"
                />
              </div>

              <div>
                <label htmlFor="memo" className="mb-2 block text-[13px] text-slate-300">
                  Memo (optional)
                </label>
                <input
                  id="memo"
                  value={memo}
                  onChange={(event) => setMemo(event.target.value)}
                  maxLength={28}
                  className="w-full rounded-lg border border-slate-800 bg-transparent px-3 py-2.5 text-[13px] text-white placeholder:text-slate-500 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/30"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !selectedWalletId}
                className="min-h-10 rounded-lg bg-purple-600 px-4 py-2 text-[13px] font-medium text-on-accent transition hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Processing..." : "Review and send XLM"}
              </button>
            </form>
          </section>
        </>
      )}

      {message && <Alert tone={tone}>{message}</Alert>}
      {confirmDialog}
    </div>
    </PageShell>
  );
}
