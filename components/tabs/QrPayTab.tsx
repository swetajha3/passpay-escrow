"use client";

import { useEffect, useState } from "react";
import {
  createQuote,
  GaianApiError,
  getOrderStatus,
  isTerminalStatus,
  msUntil,
  ORDER_STATUS_LABELS,
  parseQr,
  placeOrder,
  SAMPLE_VIETQR,
  verifyGaianPayment,
  verifyOrder,
  type Order,
  type ParsedQr,
  type Quote,
} from "@/lib/gaian-payments";
import type { InspectionCheck } from "@/lib/escrow-actions";
import {
  inspectXdr,
  signAndWaitForSubmission,
  validateWithFystack,
} from "@/lib/escrow-signing";
import { explorerTxUrl } from "@/lib/escrow-status";
import type { FystackWallet, WalletBalance } from "@/lib/fystack-wallets";
import { shortAddress } from "../CopyButton";

type Phase =
  | "idle"
  | "parsing"
  | "quoting"
  | "ordering"
  | "review"
  | "signing"
  | "tracking"
  | "finished";

type Tracker = {
  hash: string;
  stage: "verifying" | "processing" | "completed" | "failed";
  label: string;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function errorText(error: unknown) {
  if (error instanceof GaianApiError) {
    return `${error.message} (${error.code}${error.requestId ? `, request ${error.requestId}` : ""})`;
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}

function Countdown({ expiresAt, now }: { expiresAt: string; now: number }) {
  const seconds = Math.ceil(msUntil(expiresAt, now) / 1000);
  const expired = seconds <= 0;
  return (
    <span
      className={`rounded-full px-3 py-1 font-mono text-xs font-semibold ${
        expired
          ? "bg-red-500/15 text-red-300"
          : seconds <= 20
            ? "bg-amber-500/15 text-amber-300"
            : "bg-green-500/15 text-green-300"
      }`}
    >
      {expired ? "Expired" : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`}
      <span className="sr-only"> remaining</span>
    </span>
  );
}

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm text-white outline-none focus:border-blue-500 disabled:opacity-60";

export function QrPayTab({
  wallets,
  activeWalletId,
  balances,
}: {
  wallets: FystackWallet[];
  activeWalletId: string;
  balances: Record<string, WalletBalance>;
}) {
  const [qrString, setQrString] = useState("");
  const [parsed, setParsed] = useState<ParsedQr | null>(null);
  const [amount, setAmount] = useState("");
  const [payerId, setPayerId] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [checks, setChecks] = useState<InspectionCheck[]>([]);
  const [tracker, setTracker] = useState<Tracker | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  // Current time for countdowns. Starts at 0 so nothing time-dependent runs
  // during prerender; it is set from Date.now() in event handlers and the
  // 1-second ticker (a countdown only shows after a quote is fetched).
  const [now, setNow] = useState(0);

  const payer =
    wallets.find((w) => w.id === (payerId || activeWalletId)) ?? wallets[0] ?? null;
  const payerUsdc = payer ? balances[payer.address]?.usdc : null;
  const busy = ["parsing", "quoting", "ordering", "signing", "tracking"].includes(phase);

  // Tick once per second while a quote or order countdown is visible.
  const counting = !!quote && (phase === "idle" || phase === "review");
  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [counting]);

  const quoteExpired = quote ? msUntil(quote.expiresAt, now) <= 0 : false;
  const orderExpired = order ? msUntil(order.expiresAt, now) <= 0 : false;

  function resetAfterQr() {
    setQuote(null);
    setOrder(null);
    setChecks([]);
    setTracker(null);
    setProgress("");
  }

  async function readQr() {
    if (!qrString.trim()) {
      setError("Paste a merchant QR code or use the sample.");
      return;
    }
    setPhase("parsing");
    setError("");
    setParsed(null);
    resetAfterQr();
    try {
      const result = await parseQr(qrString.trim());
      if (result.isValid === false) throw new Error("Gaian says this QR code is not valid.");
      setParsed(result);
      if (result.amount && Number(result.amount) > 0) setAmount(String(result.amount));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setPhase("idle");
    }
  }

  async function getQuote() {
    if (!payer) return;
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter the amount to pay in local currency.");
      return;
    }
    setPhase("quoting");
    setError("");
    setOrder(null);
    setChecks([]);
    try {
      const result = await createQuote(qrString.trim(), value, payer.address);
      setNow(Date.now());
      setQuote(result);
    } catch (err) {
      setQuote(null);
      setError(errorText(err));
    } finally {
      setPhase("idle");
    }
  }

  async function placeAndReview() {
    if (!quote || !payer || quoteExpired) return;
    setPhase("ordering");
    setError("");
    try {
      setProgress("Placing order with Gaian...");
      const placed = await placeOrder(quote.quoteId);
      setOrder(placed);

      setProgress("Validating with Fystack...");
      await validateWithFystack(payer.id, placed.encodedTransaction);

      setProgress("Inspecting the payment transaction...");
      const inspected = await inspectXdr(placed.encodedTransaction);

      const at = Date.now();
      setNow(at);
      setChecks(verifyGaianPayment(inspected, placed, quote, payer.address, at));
      setProgress("");
      setPhase("review");
    } catch (err) {
      // A consumed quote cannot be reused; the user must get a new one.
      setOrder(null);
      setChecks([]);
      setQuote(null);
      setProgress("");
      setError(`${errorText(err)} Get a new quote to try again.`);
      setPhase("idle");
    }
  }

  async function pay() {
    if (!order || !quote || !payer || checks.some((c) => !c.ok) || orderExpired) return;

    const confirmed = window.confirm(
      `Authorize an MPC signature and pay this QR?\n\n` +
        `Merchant: ${parsed?.beneficiaryName ?? "Unknown"} (${parsed?.bankName ?? parsed?.qrProvider ?? "QR"})\n` +
        `They receive: ${quote.fiatAmount} ${quote.fiatCurrency}\n` +
        `You pay: ${order.settlementAmount} USDC\n` +
        `From: ${payer.address}\n` +
        `Network: Stellar Testnet`,
    );
    if (!confirmed) return;

    setPhase("signing");
    setError("");

    let hash = "";
    try {
      hash = await signAndWaitForSubmission(payer.id, order.encodedTransaction, setProgress);
    } catch (err) {
      setError(errorText(err));
      setPhase("review");
      setProgress("");
      return;
    }

    setPhase("tracking");
    setProgress("");
    setTracker({ hash, stage: "verifying", label: "Verifying payment with Gaian..." });

    try {
      // 1. Tell Gaian the transaction hash; status 0 means "not found yet".
      let verified = false;
      for (let i = 0; i < 24 && !verified; i++) {
        const result = await verifyOrder(order.orderId, hash);
        if (result.status === 2) {
          setTracker({
            hash,
            stage: "failed",
            label: `Gaian rejected the payment${result.reasonCode ? ` (${result.reasonCode})` : ""}: ${result.message ?? "invalid transaction"}.`,
          });
          setPhase("finished");
          return;
        }
        if (result.status === 1) verified = true;
        else await sleep(5000);
      }

      if (!verified) {
        setTracker({
          hash,
          stage: "verifying",
          label: "Submitted, but Gaian has not seen the payment yet. Check again shortly.",
        });
        setPhase("finished");
        return;
      }

      // 2. Poll the order until it reaches a final state.
      for (let i = 0; i < 60; i++) {
        const status = await getOrderStatus(order.orderId);
        const label = ORDER_STATUS_LABELS[status.status] ?? status.statusLabel;
        if (isTerminalStatus(status.status)) {
          setTracker({
            hash,
            stage: status.status === 10 ? "completed" : "failed",
            label:
              status.status === 10
                ? `Completed: the merchant received ${quote.fiatAmount} ${quote.fiatCurrency}.`
                : `Order ${label.toLowerCase()}.`,
          });
          setPhase("finished");
          return;
        }
        setTracker({ hash, stage: "processing", label: `${label}...` });
        await sleep(5000);
      }

      setTracker({
        hash,
        stage: "processing",
        label: "Still processing. The payout can take a few minutes; check back later.",
      });
      setPhase("finished");
    } catch (err) {
      setTracker({ hash, stage: "processing", label: `Status check failed: ${errorText(err)}` });
      setPhase("finished");
    }
  }

  function startOver() {
    setQrString("");
    setParsed(null);
    setAmount("");
    resetAfterQr();
    setError("");
    setPhase("idle");
  }

  const allChecksPass = checks.length > 0 && checks.every((c) => c.ok);
  const stages: Tracker["stage"][] = ["verifying", "processing", "completed"];

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="qr-heading"
        className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5"
      >
        <div>
          <h2 id="qr-heading" className="text-lg font-semibold">
            Pay a local QR
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Spend USDC at a local merchant: paste their QR, lock a 120-second
            quote, and pay. The merchant receives local currency via Gaian
            (sandbox).
          </p>
        </div>

        {wallets.length === 0 && (
          <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
            Load your Fystack wallets in the Wallet tab to pay.
          </p>
        )}

        {/* 1. QR input */}
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label htmlFor="qr-input" className="text-sm font-medium">
              Merchant QR code
            </label>
            <button
              type="button"
              onClick={() => {
                setQrString(SAMPLE_VIETQR);
                setParsed(null);
                resetAfterQr();
              }}
              disabled={busy || phase === "review"}
              className="rounded-lg border border-slate-600 px-3 py-1 text-xs hover:bg-slate-800 disabled:opacity-50"
            >
              Use Sample VietQR
            </button>
          </div>
          <textarea
            id="qr-input"
            value={qrString}
            onChange={(e) => {
              setQrString(e.target.value);
              setParsed(null);
              resetAfterQr();
            }}
            rows={3}
            spellCheck={false}
            placeholder="Paste the QR payload (e.g. 000201...)"
            disabled={busy || phase === "review"}
            className={`${inputClass} font-mono text-xs`}
          />
          <button
            type="button"
            onClick={readQr}
            disabled={busy || phase === "review" || !qrString.trim()}
            className="mt-2 w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {phase === "parsing" ? "Reading QR..." : "Read QR"}
          </button>
        </div>

        {/* Merchant preview */}
        {parsed && (
          <div className="rounded-lg bg-slate-800 p-4 text-sm">
            <p className="text-xs uppercase tracking-wide text-slate-400">Merchant</p>
            <p className="mt-1 text-lg font-semibold">
              {parsed.beneficiaryName || "Unnamed beneficiary"}
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-2 text-slate-300">
              <div>
                <dt className="text-xs text-slate-400">Bank</dt>
                <dd>{parsed.bankName || parsed.bankBin || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Account</dt>
                <dd className="font-mono text-xs">{parsed.accountNumber || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">QR type</dt>
                <dd>{parsed.qrProvider || "—"} · {parsed.country || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Amount in QR</dt>
                <dd>
                  {parsed.amount ? `${parsed.amount} ${parsed.currency ?? ""}` : "Not set"}
                </dd>
              </div>
            </dl>
          </div>
        )}

        {/* 2. Amount + quote */}
        {parsed && wallets.length > 0 && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="qr-amount" className="mb-1 block text-sm font-medium">
                  Amount ({parsed.currency || "local currency"})
                </label>
                <input
                  id="qr-amount"
                  value={amount}
                  inputMode="decimal"
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setQuote(null);
                  }}
                  disabled={busy || phase === "review"}
                  placeholder="e.g. 25000"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="qr-payer" className="mb-1 block text-sm font-medium">
                  Pay from
                </label>
                <select
                  id="qr-payer"
                  value={payer?.id ?? ""}
                  onChange={(e) => {
                    setPayerId(e.target.value);
                    setQuote(null);
                  }}
                  disabled={busy || phase === "review"}
                  className={inputClass}
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} — {shortAddress(w.address)}
                      {balances[w.address]?.usdc ? ` (${balances[w.address].usdc} USDC)` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {payer && payerUsdc === null && (
              <p className="text-xs text-amber-300">
                This wallet has no USDC balance loaded. Refresh balances in the Wallet tab.
              </p>
            )}
            <button
              type="button"
              onClick={getQuote}
              disabled={busy || phase === "review" || !payer}
              className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {phase === "quoting" ? "Getting quote..." : quote ? "Refresh quote" : "Get quote"}
            </button>
          </div>
        )}

        {/* 120-second quote box */}
        {quote && (
          <div className="space-y-2 rounded-lg border border-slate-700 bg-slate-950 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">Quote</h3>
              <Countdown expiresAt={quote.expiresAt} now={now} />
            </div>
            <p className="text-2xl font-bold">
              {quote.settlementAmount} {quote.settlementCurrency}
            </p>
            <p className="text-sm text-slate-400">
              Merchant receives {quote.fiatAmount} {quote.fiatCurrency} · Rate{" "}
              {quote.exchangeRate} {quote.fiatCurrency}/USDC
              {quote.protocolFeeUsd && ` · Fee $${quote.protocolFeeUsd}`}
            </p>
            {quoteExpired && phase !== "review" && (
              <p role="alert" className="text-sm text-red-300">
                This quote expired. Get a new quote to continue.
              </p>
            )}
            {phase !== "review" && !tracker && (
              <button
                type="button"
                onClick={placeAndReview}
                disabled={busy || quoteExpired}
                className="mt-2 w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {phase === "ordering" ? "Preparing..." : "Place order & review payment"}
              </button>
            )}
          </div>
        )}

        {/* Payment review */}
        {order && checks.length > 0 && phase === "review" && (
          <div className="space-y-3 rounded-lg border border-slate-700 bg-slate-950 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className={`font-semibold ${allChecksPass ? "text-green-400" : "text-red-400"}`}>
                {allChecksPass ? "Payment review: all checks passed" : "Payment review: checks FAILED. Do not pay."}
              </h3>
              <Countdown expiresAt={order.expiresAt} now={now} />
            </div>
            <ul className="space-y-1 text-sm">
              {checks.map((check) => (
                <li key={check.label} className="flex gap-2">
                  <span aria-hidden="true" className={check.ok ? "text-green-400" : "text-red-400"}>
                    {check.ok ? "✓" : "✗"}
                  </span>
                  <span>
                    {check.label}
                    <span className="sr-only">{check.ok ? " passed" : " failed"}</span>
                    {check.detail && (
                      <span className="ml-1 break-all font-mono text-xs text-slate-400">
                        ({check.detail})
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
              You pay {order.settlementAmount} USDC to Gaian&apos;s deposit address{" "}
              <span className="break-all font-mono text-xs">{order.depositAddress}</span>{" "}
              (memo {order.memo ?? "—"}). Gaian pays the merchant {quote?.fiatAmount}{" "}
              {quote?.fiatCurrency}. This cannot be undone.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={pay}
                disabled={!allChecksPass || orderExpired}
                className="flex-1 rounded-lg bg-amber-600 px-4 py-3 font-semibold transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {orderExpired ? "Order expired" : "Authorize & pay"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOrder(null);
                  setChecks([]);
                  setQuote(null);
                  setPhase("idle");
                }}
                className="rounded-lg border border-slate-700 px-4 py-3 font-semibold hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Order & verification tracker */}
        {tracker && (
          <div className="space-y-3 rounded-lg border border-slate-700 bg-slate-950 p-4" aria-live="polite">
            <h3 className="font-semibold">Payment status</h3>
            <ol className="grid grid-cols-3 gap-2 text-center text-xs">
              {stages.map((stage, index) => {
                const current = tracker.stage === "failed" ? -1 : stages.indexOf(tracker.stage);
                const done = tracker.stage === "completed" || index < current;
                const active = index === current && tracker.stage !== "completed";
                return (
                  <li
                    key={stage}
                    aria-current={active ? "step" : undefined}
                    className={`rounded-lg border px-2 py-2 ${
                      done
                        ? "border-green-600/50 bg-green-600/10 text-green-200"
                        : active
                          ? "border-blue-500 bg-blue-500/10 text-blue-200"
                          : "border-slate-700 text-slate-400"
                    }`}
                  >
                    {done ? "✓ " : ""}
                    {stage === "verifying" ? "Verifying" : stage === "processing" ? "Processing" : "Completed"}
                  </li>
                );
              })}
            </ol>
            <p
              role={tracker.stage === "failed" ? "alert" : "status"}
              className={`text-sm ${
                tracker.stage === "completed"
                  ? "text-green-300"
                  : tracker.stage === "failed"
                    ? "text-red-300"
                    : "text-slate-300"
              }`}
            >
              {tracker.label}
            </p>
            <p className="text-xs text-slate-400">
              Order {order?.orderId} ·{" "}
              <a
                href={explorerTxUrl(tracker.hash)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-blue-400 underline"
              >
                {tracker.hash.slice(0, 8)}…
                <span className="sr-only"> (opens Stellar Expert)</span>
              </a>
            </p>
            {phase === "finished" && (
              <button
                type="button"
                onClick={startOver}
                className="w-full rounded-lg border border-slate-700 px-4 py-3 font-semibold hover:bg-slate-800"
              >
                Pay another QR
              </button>
            )}
          </div>
        )}

        {progress && (
          <p role="status" className="text-sm text-slate-300">
            {progress}
          </p>
        )}

        {error && (
          <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
