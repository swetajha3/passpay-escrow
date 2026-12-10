
// Server-only Gaian API client.
// Docs: https://developer.gaian.network/v2/authentication
//
// Never import this file from a "use client" component: it reads the
// Gaian API secret from server environment variables.

import { createHmac, randomUUID } from "node:crypto";

if (typeof window !== "undefined") {
  throw new Error("lib/gaian.ts must only be used on the server.");
}

const DEFAULT_GAIAN_BASE_URL = "https://sandbox.gaian.network";

export type GaianResponse<T = unknown> = {
  ok: boolean;
  status: number;
  requestId: string;
  body: T;
};

function getConfig() {
  const apiKey = process.env.GAIAN_API_KEY;
  const apiSecret = process.env.GAIAN_API_SECRET;
  const baseUrl = (
    process.env.GAIAN_API_URL || DEFAULT_GAIAN_BASE_URL
  ).replace(/\/$/, "");

  if (!apiKey || !apiSecret) {
    throw new Error("Gaian API credentials are not configured.");
  }

  return { apiKey, apiSecret, baseUrl };
}

// Gaian canonicalises the body by sorting top-level keys and using
// compact JSON. We sign and send exactly that string.
function canonicalJson(body: Record<string, unknown>): string {
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(body).sort()) {
    if (body[key] !== undefined) {
      sorted[key] = body[key];
    }
  }
  return JSON.stringify(sorted);
}

// base64url WITH "=" padding. Node's digest("base64url") strips padding,
// which Gaian rejects, so convert from standard base64 instead.
function sign(secret: string, message: string): string {
  return createHmac("sha256", secret)
    .update(message)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

/** One response shape for our /api/gaian/* routes. */
export type GaianRouteBody = {
  success: boolean;
  gaianRequestId: string;
  data?: unknown;
  error?: { code: string; message: string };
};

/**
 * Normalises Gaian's envelopes. Payment endpoints return
 * { success, requestId, data } or { success: false, error: { code, message } };
 * auth/gateway errors return a flat { message }.
 */
export function normalizeGaianResponse(result: GaianResponse): {
  status: number;
  body: GaianRouteBody;
} {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const raw: any = result.body ?? {};
  const ok = result.ok && raw.success !== false;

  if (ok) {
    return {
      status: result.status,
      body: { success: true, gaianRequestId: result.requestId, data: raw.data },
    };
  }

  const code =
    typeof raw.error?.code === "string" ? raw.error.code : `HTTP_${result.status}`;
  const message =
    (typeof raw.error?.message === "string" && raw.error.message) ||
    (typeof raw.message === "string" && raw.message) ||
    "Gaian request failed.";
  /* eslint-enable @typescript-eslint/no-explicit-any */

  return {
    status: result.ok ? 502 : result.status,
    body: { success: false, gaianRequestId: result.requestId, error: { code, message } },
  };
}

/** Safe identifiers for Gaian path segments (quote/order IDs). */
export const GAIAN_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export async function gaianRequest<T = unknown>(
  method: "GET" | "POST",
  path: string,
  options: {
    query?: Record<string, string>;
    body?: Record<string, unknown>;
  } = {},
): Promise<GaianResponse<T>> {
  const { apiKey, apiSecret, baseUrl } = getConfig();

  const query = options.query
    ? new URLSearchParams(options.query).toString()
    : "";
  const bodyString =
    method === "POST" && options.body ? canonicalJson(options.body) : "";
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const requestId = randomUUID();

  // message = apiKey + METHOD + path + query + body + timestamp
  const signature = sign(
    apiSecret,
    apiKey + method + path + query + bodyString + timestamp,
  );

  const response = await fetch(
    `${baseUrl}${path}${query ? `?${query}` : ""}`,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Gaian-Key": apiKey,
        "X-Gaian-Signature": signature,
        "X-Gaian-Timestamp": timestamp,
        "X-Request-ID": requestId,
      },
      body: bodyString || undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    },
  );

  const text = await response.text();
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { error: "Gaian returned a non-JSON response." };
  }

  return {
    ok: response.ok,
    status: response.status,
    requestId,
    body: body as T,
  };
}
