
// Shared browser helpers for the prepare -> validate -> inspect -> sign flow.
// All requests go through our own /api routes; no secrets here.

/* eslint-disable @typescript-eslint/no-explicit-any */
function unwrap(data: any): any {
  return data?.data?.data ?? data?.data ?? data;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fystack checks the wallet owns and can sign this transaction. */
export async function validateWithFystack(walletId: string, unsignedXdr: string) {
  const response = await fetch("/api/escrow/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ walletId, unsignedXdr }),
  });
  const result = unwrap(await response.json().catch(() => ({})));

  if (!response.ok || result?.valid !== true) {
    throw new Error(result?.error || "Fystack validation failed.");
  }
}

/** Decodes the unsigned transaction on our server (read-only). */
export async function inspectXdr(unsignedXdr: string): Promise<any> {
  const response = await fetch("/api/trustless-work/inspect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ unsignedXdr }),
  });
  const inspected = await response.json().catch(() => ({}));

  if (!response.ok || inspected.success !== true) {
    throw new Error(inspected.error || "Transaction inspection failed.");
  }

  return inspected;
}

/**
 * Requests the MPC signature and polls until Fystack reports the
 * transaction as submitted. Submitted is NOT ledger confirmation:
 * callers must still verify the resulting on-chain state.
 */
export async function signAndWaitForSubmission(
  walletId: string,
  unsignedXdr: string,
  onProgress: (message: string) => void,
): Promise<string> {
  onProgress("Requesting Fystack MPC signature...");

  const signRes = await fetch("/api/escrow/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ walletId, unsignedXdr }),
  });
  let result = unwrap(await signRes.json().catch(() => ({})));

  if (!signRes.ok || result?.status === "error") {
    throw new Error(result?.error || "MPC signing failed.");
  }

  const requestId: string = result?.id ?? "";
  let hash: string = result?.hash ?? "";

  for (let i = 0; result?.status !== "submitted" && i < 40; i++) {
    if (!requestId) {
      throw new Error("Fystack did not return a signing request ID.");
    }
    onProgress(`Waiting for MPC signature... (${result?.status ?? "pending"})`);
    await sleep(3000);

    const statusRes = await fetch(
      `/api/escrow/sign-status?id=${encodeURIComponent(requestId)}`,
      { cache: "no-store" },
    );
    result = unwrap(await statusRes.json().catch(() => ({})));

    if (!statusRes.ok || result?.status === "error") {
      throw new Error(result?.error || "Signing failed.");
    }
    hash = result?.hash || hash;
  }

  if (result?.status !== "submitted") {
    throw new Error("Signing is taking too long. Check the status again shortly.");
  }

  return hash;
}

/** Polls `check` until it returns a value, or gives up (returns null). */
export async function waitFor<T>(
  check: () => Promise<T | null>,
  { attempts = 20, intervalMs = 4000 } = {},
): Promise<T | null> {
  for (let i = 0; i < attempts; i++) {
    await sleep(intervalMs);
    const value = await check().catch(() => null);
    if (value) return value;
  }
  return null;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
