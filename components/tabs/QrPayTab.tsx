"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  createQuoteOrDemo,
  GaianApiError,
  getOrderStatus,
  isTerminalStatus,
  msUntil,
  ORDER_STATUS_LABELS,
  parseQrOrDemo,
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
import {
  Alert,
  Button,
  Card,
  Chip,
  Field,
  Icon,
  inputClass,
  insetClass,
  Pill,
  ProgressLine,
  ReviewPanel,
  TxLink,
} from "../ui";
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

/** Gaian holds a quote for 120 seconds; under 30 seconds it turns amber. */
const QUOTE_SECONDS = 120;
const WARN_SECONDS = 30;

function secondsLeft(expiresAt: string, now: number) {
  return Math.max(0, Math.ceil(msUntil(expiresAt, now) / 1000));
}

function mmss(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function countdownTone(seconds: number) {
  return seconds <= 0 ? "rose" : seconds <= WARN_SECONDS ? "amber" : "accent";
}

const TIMER_TEXT = { rose: "text-rose-300", amber: "text-amber-300", accent: "text-white" } as const;
const BAR_FILL = { rose: "bg-rose-400", amber: "bg-amber-400", accent: "bg-accent-400" } as const;

/** MM:SS monospace timer. */
function Countdown({ expiresAt, now }: { expiresAt: string; now: number }) {
  const seconds = secondsLeft(expiresAt, now);
  const tone = countdownTone(seconds);
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums ${TIMER_TEXT[tone]}`}>
      <Icon name="clock" className="h-3.5 w-3.5 opacity-70" />
      {mmss(seconds)}
      <span className="sr-only">{seconds <= 0 ? " expired" : " remaining"}</span>
    </span>
  );
}

/** The bar drains as the 120-second quote runs out. */
function CountdownBar({ expiresAt, now }: { expiresAt: string; now: number }) {
  const left = secondsLeft(expiresAt, now);
  const percent = Math.min(100, (left / QUOTE_SECONDS) * 100);
  return (
    <div
      role="progressbar"
      aria-label="Quote time remaining"
      aria-valuemin={0}
      aria-valuemax={QUOTE_SECONDS}
      aria-valuenow={left}
      aria-valuetext={`${left} seconds left`}
      className="h-1.5 overflow-hidden rounded-full bg-raised ring-1 ring-inset ring-line"
    >
      <div
        className={`h-full rounded-full transition-[width,background-color] duration-1000 ease-linear ${BAR_FILL[countdownTone(left)]}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

/** One label / value row of the receipt. */
function ReceiptRow({ label, children, mono = false }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="shrink-0 text-[13px] text-slate-500">{label}</dt>
      <dd className={`min-w-0 break-all text-right text-slate-200 ${mono ? "font-mono text-xs" : "text-[13px]"}`}>
        {children}
      </dd>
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
      const result = await parseQrOrDemo(qrString.trim());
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
      const result = await createQuoteOrDemo(qrString.trim(), value, payer.address);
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
    // A simulated quote has no real order behind it: never place one.
    if (!quote || !payer || quoteExpired || quote.simulated) return;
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
  const locked = busy || phase === "review";
  const simulated = !!(parsed?.simulated || quote?.simulated);

  return (
    <div className="space-y-5">
      <Card
        id="qr"
        icon="qr"
        title="Pay Local QR"
        description="Paste a merchant QR, lock a 120-second quote and pay in USDC. The merchant receives local currency via Gaian (sandbox)."
      >
        {simulated && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-amber-400/25 bg-amber-500/[0.08] px-3.5 py-3"
          >
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
            <div className="min-w-0 text-[13px] leading-relaxed">
              <p className="font-medium text-amber-200">Demo Fallback Active — Gaian Sandbox Unreachable</p>
              <p className="text-amber-200/75">
                Showing sample data so you can see the flow. The rate is illustrative, and ordering is off
                until Gaian responds.
              </p>
            </div>
          </div>
        )}

        {wallets.length === 0 && (
          <Alert tone="warning">Load your Fystack wallets in the Wallet tab to pay.</Alert>
        )}

        {/* Two columns on laptops once a QR is read: merchant left, payment right. */}
        <div className={parsed ? "grid items-start gap-5 lg:grid-cols-2 lg:gap-8" : "lg:max-w-2xl"}>
          <div className="space-y-5">
            {/* 1. QR input */}
            <div>
              <Field
                id="qr-input"
                label="Merchant QR code"
                action={
                  <Chip
                    icon="qr"
                    onClick={() => {
                      setQrString(SAMPLE_VIETQR);
                      setParsed(null);
                      resetAfterQr();
                    }}
                    disabled={locked}
                  >
                    Use Sample VietQR
                  </Chip>
                }
              >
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
                  disabled={locked}
                  placeholder="000201010212…"
                  className={`${inputClass} resize-none font-mono text-xs leading-relaxed`}
                />
              </Field>
              <p id="qr-input-hint" className="mt-1.5 text-[12px] text-slate-500">
                The text inside the merchant&apos;s QR code (VietQR starts with 000201).
              </p>
              {!parsed && (
                <Button
                  onClick={readQr}
                  loading={phase === "parsing"}
                  disabled={locked || !qrString.trim()}
                  icon="qr"
                  className="mt-3 w-full"
                >
                  {phase === "parsing" ? "Reading QR…" : "Read QR"}
                </Button>
              )}
            </div>

            {/* Merchant receipt */}
            {parsed && (
              <div className={`${insetClass} overflow-hidden`}>
                <div className="flex items-start justify-between gap-3 p-4 pb-3">
                  <div className="min-w-0">
                    <p className="text-[12px] text-slate-500">Pay to</p>
                    <p className="mt-0.5 truncate text-base font-semibold tracking-tight text-white">
                      {parsed.beneficiaryName || "Unnamed beneficiary"}
                    </p>
                  </div>
                  {parsed.simulated ? (
                    <Pill tone="amber" dot>
                      Demo data
                    </Pill>
                  ) : (
                    <Pill tone="emerald" dot>
                      Verified by Gaian
                    </Pill>
                  )}
                </div>
                <dl className="mx-4 border-t border-dashed border-line-strong py-2">
                  <ReceiptRow label="Bank">{parsed.bankName || parsed.bankBin || "—"}</ReceiptRow>
                  <ReceiptRow label="Account" mono>
                    {parsed.accountNumber || "—"}
                  </ReceiptRow>
                  <ReceiptRow label="QR type">
                    {parsed.qrProvider || "—"} · {parsed.country || "—"}
                  </ReceiptRow>
                </dl>
                <div className="flex items-baseline justify-between gap-4 border-t border-dashed border-line-strong bg-canvas/40 px-4 py-3">
                  <span className="text-[13px] text-slate-500">Amount in QR</span>
                  {parsed.amount ? (
                    <span className="font-mono text-lg font-semibold text-white">
                      {Number(parsed.amount).toLocaleString()}{" "}
                      <span className="text-xs font-medium text-slate-400">{parsed.currency ?? ""}</span>
                    </span>
                  ) : (
                    <span className="text-[13px] text-slate-400">Not set · enter below</span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-5 empty:hidden">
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
                      disabled={locked}
                      className={`${inputClass} font-mono`}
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
                      disabled={locked}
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
                {!quote && (
                  <Button
                    onClick={getQuote}
                    loading={phase === "quoting"}
                    disabled={locked || !payer}
                    icon="clock"
                    className="w-full"
                  >
                    {phase === "quoting" ? "Getting quote…" : "Get 120-second quote"}
                  </Button>
                )}
              </div>
            )}

            {/* 120-second quote */}
            {quote && (
              <div
                className={`space-y-3 rounded-xl border p-4 transition-colors duration-300 ${
                  quoteExpired
                    ? "border-rose-400/30 bg-rose-500/[0.06]"
                    : secondsLeft(quote.expiresAt, now) <= WARN_SECONDS
                      ? "border-amber-400/30 bg-amber-500/[0.06]"
                      : "border-accent-400/30 bg-accent-500/[0.07]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[13px] font-medium text-slate-300">You pay</h3>
                  <Countdown expiresAt={quote.expiresAt} now={now} />
                </div>
                <p className="flex items-baseline gap-2">
                  <span className="font-mono text-[2rem] font-semibold leading-none tracking-tight text-white">
                    {quote.settlementAmount}
                  </span>
                  <span className="text-sm font-medium text-slate-400">{quote.settlementCurrency}</span>
                </p>
                <CountdownBar expiresAt={quote.expiresAt} now={now} />
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
                  <dt className="text-slate-500">Merchant receives</dt>
                  <dd className="text-right font-mono text-slate-200">
                    {Number(quote.fiatAmount).toLocaleString()} {quote.fiatCurrency}
                  </dd>
                  <dt className="text-slate-500">Rate</dt>
                  <dd className="text-right font-mono text-slate-200">
                    {quote.exchangeRate} {quote.fiatCurrency}/USDC
                  </dd>
                  {quote.protocolFeeUsd && (
                    <>
                      <dt className="text-slate-500">Fee</dt>
                      <dd className="text-right font-mono text-slate-200">${quote.protocolFeeUsd}</dd>
                    </>
                  )}
                </dl>

                {phase !== "review" && !tracker && (
                  quoteExpired ? (
                    <div className="space-y-2.5 pt-1">
                      <p className="text-[13px] text-rose-200">
                        This quote expired at 00:00. Refresh it to lock a new rate.
                      </p>
                      <Button
                        onClick={getQuote}
                        loading={phase === "quoting"}
                        disabled={busy || !payer}
                        icon="refresh"
                        className="w-full"
                      >
                        {phase === "quoting" ? "Refreshing…" : "Refresh Quote"}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                      <Button
                        size="lg"
                        onClick={placeAndReview}
                        loading={phase === "ordering"}
                        disabled={busy || !!quote.simulated}
                        icon="send"
                        className="flex-1"
                      >
                        {phase === "ordering" ? "Preparing…" : quote.simulated ? "Place Order · needs live Gaian" : "Place Order"}
                      </Button>
                      <Button
                        variant="secondary"
                        size="lg"
                        onClick={getQuote}
                        disabled={busy || !payer}
                        icon="refresh"
                        aria-label="Refresh quote"
                      >
                        <span className="sm:sr-only">Refresh quote</span>
                      </Button>
                    </div>
                  )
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
                  (memo <span className="font-mono text-xs">{order.memo ?? "—"}</span>). Gaian pays the merchant {quote?.fiatAmount}{" "}
                  {quote?.fiatCurrency}. This cannot be undone.
                  <span className="mt-2 flex flex-wrap gap-2">
                    <CopyButton value={order.depositAddress} label="Gaian deposit address" text="Copy address" />
                    {order.memo && <CopyButton value={order.memo} label="payment memo" text="Copy memo" />}
                  </span>
                </Alert>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="warning"
                    size="lg"
                    icon="fingerprint"
                    onClick={pay}
                    disabled={!allChecksPass || orderExpired}
                    className="flex-1"
                  >
                    {orderExpired ? "Order expired" : "Authorize & pay"}
                  </Button>
                  <Button
                    variant="secondary"
                    size="lg"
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

            {/* Live verification tracker */}
            {tracker && (
              <div className={`${insetClass} space-y-4 p-4`} aria-live="polite">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[13px] font-semibold text-white">Payment status</h3>
                  {tracker.stage === "completed" ? (
                    <Pill tone="emerald" dot>Completed</Pill>
                  ) : tracker.stage === "failed" ? (
                    <Pill tone="rose" dot>Failed</Pill>
                  ) : (
                    <Pill tone="accent" dot live={phase === "tracking"}>
                      {phase === "tracking" ? "Live" : "Pending"}
                    </Pill>
                  )}
                </div>

                <ol className="space-y-0">
                  {(
                    [
                      {
                        title: "Order Placed",
                        state: "done",
                        detail: order ? (
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="break-all font-mono text-[11px] text-slate-400">{order.orderId}</span>
                            <CopyButton value={order.orderId} label="Gaian order ID" iconOnly />
                          </span>
                        ) : null,
                      },
                      {
                        title: "On-Chain Sent",
                        state: "done",
                        detail: (
                          <span className="flex flex-wrap items-center gap-2">
                            <TxLink hash={tracker.hash} className="text-accent-300" />
                            <CopyButton value={tracker.hash} label="transaction hash" iconOnly />
                          </span>
                        ),
                      },
                      {
                        title: "Verified",
                        state:
                          tracker.stage === "completed"
                            ? "done"
                            : tracker.stage === "failed"
                              ? "failed"
                              : "active",
                        detail:
                          tracker.stage === "verifying" || tracker.stage === "processing" ? (
                            <span className="text-[12px] text-slate-400">{tracker.label}</span>
                          ) : null,
                      },
                    ] as const
                  ).map((step, index, all) => {
                    const pulsing = step.state === "active" && phase === "tracking";
                    return (
                      <li key={step.title} className="relative flex gap-3 pb-5 last:pb-0">
                        {index < all.length - 1 && (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-1 left-[0.6875rem] top-7 w-0.5 rounded-full bg-emerald-400/60"
                          />
                        )}
                        <span
                          aria-hidden="true"
                          className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                            step.state === "done"
                              ? "bg-emerald-500 text-on-bright"
                              : step.state === "failed"
                                ? "bg-rose-500 text-on-accent"
                                : "bg-accent-500/20 text-accent-300 ring-1 ring-inset ring-accent-400/50"
                          }`}
                        >
                          {step.state === "done" ? (
                            <Icon name="check" className="h-3.5 w-3.5" />
                          ) : step.state === "failed" ? (
                            <Icon name="x" className="h-3.5 w-3.5" />
                          ) : (
                            <span className={`h-2 w-2 rounded-full bg-accent-400 ${pulsing ? "live-dot text-accent-400" : ""}`} />
                          )}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1 pt-0.5">
                          <p
                            className={`text-[13px] font-medium ${
                              step.state === "failed" ? "text-rose-200" : "text-slate-100"
                            }`}
                          >
                            {step.title}
                            <span className="sr-only">
                              {step.state === "done" ? " (done)" : step.state === "failed" ? " (failed)" : " (in progress)"}
                            </span>
                          </p>
                          {step.detail}
                        </div>
                      </li>
                    );
                  })}
                </ol>

                {tracker.stage === "completed" && <Alert tone="success">{tracker.label}</Alert>}
                {tracker.stage === "failed" && <Alert tone="error">{tracker.label}</Alert>}

                {phase === "finished" && (
                  <Button variant="secondary" icon="qr" onClick={startOver} className="w-full">
                    Pay another QR
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        <ProgressLine text={progress} busy={busy} />

        {error && <Alert tone="error">{error}</Alert>}
      </Card>
      {confirmDialog}
    </div>
  );
}
