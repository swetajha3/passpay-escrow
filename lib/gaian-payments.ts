
// Browser-safe Gaian QR payment helpers: calls our /api/gaian/* routes
// (which hold the HMAC secret) and verifies Gaian's unsigned Stellar
// transaction before the user signs it.
//
// Field names follow Gaian's v2 docs (developer.gaian.network). The docs
// do not say whether the Stellar XDR is a classic `payment` or a Soroban
// USDC `transfer`, so both shapes are accepted and checked strictly.

import { toStroops, type InspectionCheck } from "./escrow-actions";

/** Circle testnet USDC: classic issuer and its Stellar Asset Contract. */
export const TESTNET_USDC_ISSUER =
  "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
export const TESTNET_USDC_ASSET = `USDC:${TESTNET_USDC_ISSUER}`;
export const TESTNET_USDC_CONTRACT =
  "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";

/** Sandbox VietQR sample from Gaian's docs ("Sandbox test data"). */
export const SAMPLE_VIETQR =
  "00020101021238600010A00000072701300006970407011697040000000000180208QRIBFTTA53037045802VN63047A5B";

export type ParsedQr = {
  isValid?: boolean;
  country?: string;
  qrProvider?: string;
  bankName?: string | null;
  bankBin?: string;
  accountNumber?: string;
  beneficiaryName?: string;
  amount?: number | string | null;
  currency?: string;
  purpose?: string;
  /** Demo data shown because the Gaian sandbox was unreachable. */
  simulated?: boolean;
};

export type Quote = {
  quoteId: string;
  fiatAmount: number;
  fiatCurrency: string;
  settlementAmount: string;
  settlementCurrency: string;
  exchangeRate: string;
  protocolFeeUsd?: string;
  minimumFeeUsd?: string;
  tenantFeeUsd?: string;
  expiresAt: string;
  /** Demo data shown because the Gaian sandbox was unreachable. */
  simulated?: boolean;
};

export type Order = {
  orderId: string;
  status: number;
  statusLabel: string;
  depositAddress: string;
  encodedTransaction: string;
  expiresAt: string;
  memo?: string;
  settlementAmount: string;
  settlementCurrency: string;
  tokenAddress: string;
};

export type VerifyResult = {
  status: number;
  statusLabel: string;
  message?: string;
  reasonCode?: string;
};

export type OrderStatus = {
  status: number;
  statusLabel: string;
  transactionHash?: string;
  updatedAt?: string;
};

export class GaianApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = "GaianApiError";
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
async function callGaian<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { cache: "no-store", ...init });
  const json: any = await response.json().catch(() => ({}));

  if (!response.ok || json.success !== true) {
    throw new GaianApiError(
      json.error?.message || "Gaian request failed.",
      json.error?.code || `HTTP_${response.status}`,
      json.gaianRequestId,
    );
  }

  return json.data as T;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const post = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const parseQr = (qrString: string) =>
  callGaian<ParsedQr>("/api/gaian/parse-qr", post({ qrString }));

export const createQuote = (qrString: string, amount: number, fromAddress: string) =>
  callGaian<Quote>("/api/gaian/quote", post({ qrString, amount, fromAddress }));

/* ---------- Demo fallback (sample VietQR only) ---------- */

/** Gaian (or its sandbox gateway) failed on its side: 5xx or unreachable. */
export function isGaianOutage(error: unknown) {
  return (
    error instanceof GaianApiError &&
    (error.code === "GAIAN_UNREACHABLE" || /^HTTP_5\d\d$/.test(error.code))
  );
}

/** Illustrative rate for the demo quote; not a market rate. */
const DEMO_VND_PER_USDC = 25400;

/**
 * Reads a QR through Gaian. If Gaian is down and this is the sample
 * VietQR, returns what the sample encodes (VietQR, bank BIN 970407,
 * VND, no amount), marked simulated. A real merchant QR never gets
 * demo data.
 */
export async function parseQrOrDemo(qrString: string): Promise<ParsedQr> {
  try {
    return await parseQr(qrString);
  } catch (error) {
    if (qrString !== SAMPLE_VIETQR || !isGaianOutage(error)) throw error;
    return {
      isValid: true,
      country: "VN",
      qrProvider: "VietQR",
      bankBin: "970407",
      beneficiaryName: "Sample merchant",
      amount: null,
      currency: "VND",
      simulated: true,
    };
  }
}

/**
 * Gets a 120-second quote. Same fallback rule as parseQrOrDemo: only for
 * the sample VietQR during a Gaian outage. A simulated quote can never be
 * turned into an order.
 */
export async function createQuoteOrDemo(
  qrString: string,
  amount: number,
  fromAddress: string,
): Promise<Quote> {
  try {
    return await createQuote(qrString, amount, fromAddress);
  } catch (error) {
    if (qrString !== SAMPLE_VIETQR || !isGaianOutage(error)) throw error;
    return {
      quoteId: "demo-quote",
      fiatAmount: amount,
      fiatCurrency: "VND",
      settlementAmount: (amount / DEMO_VND_PER_USDC).toFixed(2),
      settlementCurrency: "USDC",
      exchangeRate: String(DEMO_VND_PER_USDC),
      expiresAt: new Date(Date.now() + 120_000).toISOString(),
      simulated: true,
    };
  }
}

export const placeOrder = (quoteId: string) =>
  callGaian<Order>("/api/gaian/order", post({ quoteId }));

export const verifyOrder = (orderId: string, transactionHash: string) =>
  callGaian<VerifyResult>("/api/gaian/verify", post({ orderId, transactionHash }));

export const getOrderStatus = (orderId: string) =>
  callGaian<OrderStatus>(`/api/gaian/order/${encodeURIComponent(orderId)}`);

/** Gaian order status codes (GET /api/v2/orders/{id}). */
export const ORDER_STATUS_LABELS: Record<number, string> = {
  0: "Pending",
  1: "Awaiting deposit",
  2: "Payment received",
  3: "Queued",
  4: "Processing payout",
  10: "Completed",
  20: "Failed",
  21: "Cancelled",
  22: "Expired",
  99: "Unknown",
};

export const isTerminalStatus = (status: number) =>
  status === 10 || status === 20 || status === 21 || status === 22;

/** Milliseconds left until an ISO timestamp (never negative). */
export function msUntil(iso: string, now: number) {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.max(0, t - now) : 0;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Verifies Gaian's unsigned payment transaction against the order and
 * quote. Every check must pass before signing is allowed.
 */
export function verifyGaianPayment(
  inspected: any,
  order: Order,
  quote: Quote,
  payer: string,
  now: number,
): InspectionCheck[] {
  const op = inspected?.operations?.[0];
  const expected = toStroops(order.settlementAmount ?? "");
  const quoted = toStroops(quote.settlementAmount ?? "");

  const isPayment = op?.type === "payment";
  const isSacTransfer =
    op?.type === "invokeHostFunction" &&
    op?.functionName === "transfer" &&
    op?.contractAddress === TESTNET_USDC_CONTRACT;

  const destination = isPayment ? op?.destination : op?.args?.[1];
  const from = isPayment ? inspected?.sourceAccount : op?.args?.[0];
  const amountStroops = isPayment
    ? toStroops(String(op?.amount ?? ""))
    : typeof op?.args?.[2] === "string" && /^\d+$/.test(op.args[2])
      ? BigInt(op.args[2])
      : null;

  const maxTime = Number(inspected?.timeBounds?.maxTime ?? 0);

  return [
    {
      label: "Single operation",
      ok: inspected?.operationCount === 1,
      detail: `${inspected?.operationCount ?? "?"} operation(s)`,
    },
    {
      label: "USDC payment",
      ok: isPayment || isSacTransfer,
      detail: isPayment ? "payment" : op?.functionName ?? op?.type,
    },
    {
      label: "Paid from your wallet",
      ok:
        inspected?.sourceAccount === payer &&
        (op?.source == null || op?.source === payer) &&
        from === payer,
      detail: inspected?.sourceAccount,
    },
    {
      label: "Testnet USDC (Circle testnet issuer)",
      ok:
        order.tokenAddress === TESTNET_USDC_ASSET &&
        (isSacTransfer || op?.asset === TESTNET_USDC_ASSET),
      detail: isPayment ? op?.asset : op?.contractAddress,
    },
    {
      label: "To Gaian's deposit address",
      ok: !!order.depositAddress && destination === order.depositAddress,
      detail: destination,
    },
    {
      label: `Amount is ${order.settlementAmount} USDC`,
      ok: expected !== null && amountStroops !== null && amountStroops === expected,
      detail: isPayment ? `${op?.amount} USDC` : `${op?.args?.[2]} stroops`,
    },
    {
      label: "Matches the quote",
      ok: expected !== null && quoted !== null && expected === quoted,
      detail: `quoted ${quote.settlementAmount} USDC`,
    },
    {
      label: "Order memo included",
      ok:
        !!order.memo &&
        inspected?.memo?.type === "text" &&
        inspected?.memo?.value === order.memo,
      detail: inspected?.memo?.value ?? "none",
    },
    {
      label: "Order not expired",
      ok: msUntil(order.expiresAt, now) > 0 && (!maxTime || maxTime * 1000 > now),
      detail: order.expiresAt,
    },
  ];
}
/* eslint-enable @typescript-eslint/no-explicit-any */
