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
import type { FystackWallet, WalletBalance } from "@/lib/fystack-wallets";
import { CopyButton, shortAddress } from "../CopyButton";
import { Alert, Button, Card, Field, Icon, inputClass, ProgressLine, ReviewPanel } from "../ui";
import { useConfirm } from "../ConfirmDialog";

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

/** Gaian holds a quote for 120 seconds; the bar drains as it runs out. */
const QUOTE_SECONDS = 120;

function CountdownBar({ expiresAt, now }: { expiresAt: string; now: number }) {
  const left = Math.max(0, msUntil(expiresAt, now) / 1000);
  const percent = Math.min(100, (left / QUOTE_SECONDS) * 100);
  const tone = left <= 0 ? "bg-red-400" : left <= 20 ? "bg-amber-400" : "bg-green-400";
  return (
    <div
      role="progressbar"
      aria-label="Quote time remaining"
      aria-valuemin={0}
      aria-valuemax={QUOTE_SECONDS}
      aria-valuenow={Math.ceil(left)}
      aria-valuetext={`${Math.ceil(left)} seconds left`}
      className="h-1.5 overflow-hidden rounded-full bg-slate-800"
    >
      <div
        className={`h-full rounded-full transition-[width,background-color] duration-1000 ease-linear ${tone}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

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
  const { confirm, confirmDialog } = useConfirm();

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

    const confirmed = await confirm({
      title: "Authorize this payment",
      message:
        "Fystack will add an MPC signature and send the USDC to Gaian, who pays the merchant. This cannot be undone.",
      rows: [
        {
          label: "Merchant",
          value: `${parsed?.beneficiaryName ?? "Unknown"} (${parsed?.bankName ?? parsed?.qrProvider ?? "QR"})`,
        },
        { label: "They receive", value: `${quote.fiatAmount} ${quote.fiatCurrency}` },
        { label: "You pay", value: `${order.settlementAmount} USDC` },
        { label: "From", value: payer.address, mono: true },
        { label: "Network", value: "Stellar Testnet" },
      ],
      confirmLabel: "Authorize & pay",
      tone: "money",
    });
    if (!confirmed) return;
    // The order can expire while the dialog is open.
    if (msUntil(order.expiresAt, Date.now()) <= 0) {
      setError("The order expired before you confirmed. Get a new quote.");
      return;
    }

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
    <div className="space-y-10">
      <Card
        id="qr"
        icon="qr"
        title="Pay a local QR"
        description="Spend USDC at a local merchant: paste their QR, lock a 120-second quote, and pay. The merchant receives local currency via Gaian (sandbox)."
      >

        {wallets.length === 0 && (
          <Alert tone="warning">Load your Fystack wallets in the Wallet tab to pay.</Alert>
        )}

        {/* 1. QR input */}
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label htmlFor="qr-input" className="text-sm font-medium text-slate-200">
              Merchant QR code
            </label>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQrString(SAMPLE_VIETQR);
                setParsed(null);
                resetAfterQr();
              }}
              disabled={busy || phase === "review"}
            >
              Use Sample VietQR
            </Button>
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
            aria-describedby="qr-input-hint"
            disabled={busy || phase === "review"}
            className={`${inputClass} font-mono text-xs`}
          />
          <p id="qr-input-hint" className="mt-1 text-xs text-slate-500">
            The text inside the merchant&apos;s QR code (VietQR starts with 000201).
          </p>
          <Button
            onClick={readQr}
            loading={phase === "parsing"}
            disabled={busy || phase === "review" || !qrString.trim()}
            className="mt-3 w-full"
          >
            {phase === "parsing" ? "Reading QR…" : "Read QR"}
          </Button>
        </div>

        {/* Merchant preview */}
        {parsed && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-emerald-300">
              <Icon name="check" className="h-3.5 w-3.5" /> Merchant verified by Gaian
            </p>
            <p className="mt-1 text-[15px] font-medium text-white">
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
              <Field id="qr-amount" label={`Amount (${parsed.currency || "local currency"})`}>
                <input
                  id="qr-amount"
                  value={amount}
                  inputMode="decimal"
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setQuote(null);
                  }}
                  disabled={busy || phase === "review"}
                  className={inputClass}
                />
              </Field>
              <Field id="qr-payer" label="Pay from">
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
              </Field>
            </div>
            {payer && payerUsdc === null && (
              <Alert tone="warning">
                No USDC balance loaded for this wallet. Refresh balances in the Wallet tab.
              </Alert>
            )}
            <Button
              onClick={getQuote}
              loading={phase === "quoting"}
              disabled={busy || phase === "review" || !payer}
              className="w-full"
            >
              {phase === "quoting" ? "Getting quote…" : quote ? "Refresh quote" : "Get quote"}
            </Button>
          </div>
        )}

        {/* 120-second quote box */}
        {quote && (
          <div className="space-y-2 rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-indigo-300">You pay</h3>
              <Countdown expiresAt={quote.expiresAt} now={now} />
            </div>
            <CountdownBar expiresAt={quote.expiresAt} now={now} />
            <p className="tabular text-2xl font-medium tracking-tight text-white">
              {quote.settlementAmount} <span className="text-lg text-slate-400">{quote.settlementCurrency}</span>
            </p>
            <p className="text-sm text-slate-400">
              Merchant receives {quote.fiatAmount} {quote.fiatCurrency} · Rate{" "}
              {quote.exchangeRate} {quote.fiatCurrency}/USDC
              {quote.protocolFeeUsd && ` · Fee $${quote.protocolFeeUsd}`}
            </p>
            {quoteExpired && phase !== "review" && (
              <Alert tone="error">This quote expired. Get a new quote to continue.</Alert>
            )}
            {phase !== "review" && !tracker && (
              <Button
                onClick={placeAndReview}
                loading={phase === "ordering"}
                disabled={busy || quoteExpired}
                className="mt-2 w-full"
              >
                {phase === "ordering" ? "Preparing…" : "Place order & review payment"}
              </Button>
            )}
          </div>
        )}

        {/* Payment review */}
        {order && checks.length > 0 && phase === "review" && (
          <ReviewPanel
            subject="Payment"
            checks={checks}
            aside={<Countdown expiresAt={order.expiresAt} now={now} />}
          >
            <Alert tone="warning">
              You pay <strong>{order.settlementAmount} USDC</strong> to Gaian&apos;s deposit
              address <span className="break-all font-mono text-xs">{order.depositAddress}</span>{" "}
              (memo {order.memo ?? "—"}). Gaian pays the merchant {quote?.fiatAmount}{" "}
              {quote?.fiatCurrency}. This cannot be undone.
              <span className="mt-2 flex flex-wrap gap-2">
                <CopyButton value={order.depositAddress} label="Gaian deposit address" text="Copy address" />
                {order.memo && <CopyButton value={order.memo} label="payment memo" text="Copy memo" />}
              </span>
            </Alert>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                variant="warning"
                onClick={pay}
                disabled={!allChecksPass || orderExpired}
                className="flex-1"
              >
                {orderExpired ? "Order expired" : "Authorize & pay"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setOrder(null);
                  setChecks([]);
                  setQuote(null);
                  setPhase("idle");
                }}
              >
                Cancel
              </Button>
            </div>
          </ReviewPanel>
        )}

        {/* Order & verification tracker */}
        {tracker && (
          <div
            className={`space-y-4 rounded-xl border p-4 ${
              tracker.stage === "completed"
                ? "border-emerald-500/40 bg-emerald-500/5"
                : tracker.stage === "failed"
                  ? "border-red-500/40 bg-red-500/5"
                  : "border-slate-800 bg-slate-950/60"
            }`}
            aria-live="polite"
          >
            <h3 className="text-[13px] font-medium text-white">Payment status</h3>
            <ol className="grid grid-cols-3 gap-2 text-center text-xs">
              {stages.map((stage, index) => {
                const current = tracker.stage === "failed" ? -1 : stages.indexOf(tracker.stage);
                const done = tracker.stage === "completed" || index < current;
                const active = index === current && tracker.stage !== "completed";
                return (
                  <li
                    key={stage}
                    aria-current={active ? "step" : undefined}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 ${
                      done
                        ? "border-emerald-600/50 bg-emerald-600/10 text-emerald-200"
                        : active
                          ? "border-blue-500 bg-blue-500/10 text-blue-200"
                          : "border-slate-800 text-slate-500"
                    }`}
                  >
                    {done && <Icon name="check" className="h-3.5 w-3.5" />}
                    {stage === "verifying" ? "Verifying" : stage === "processing" ? "Processing" : "Completed"}
                  </li>
                );
              })}
            </ol>
            {tracker.stage === "completed" ? (
              <Alert tone="success">{tracker.label}</Alert>
            ) : tracker.stage === "failed" ? (
              <Alert tone="error">{tracker.label}</Alert>
            ) : (
              <ProgressLine text={tracker.label} busy={phase === "tracking"} />
            )}
            {order && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
                Order <span className="break-all font-mono text-xs">{order.orderId}</span>
                <CopyButton value={order.orderId} label="Gaian order ID" />
              </p>
            )}
            <ProgressLine text="Payment transaction" hash={tracker.hash} />
            {phase === "finished" && (
              <Button variant="secondary" onClick={startOver} className="w-full">
                Pay another QR
              </Button>
            )}
          </div>
        )}

        <ProgressLine text={progress} busy={busy} />

        {error && <Alert tone="error">{error}</Alert>}
      </Card>
      {confirmDialog}
    </div>
  );
}
