
// Shared types used by API routes and the browser UI.
// This file must stay free of secrets and server-only imports.

/** Error shape returned by our API routes. */
export type ApiError = {
  /** Machine-readable code, e.g. "SUBMISSION_FAILED" or "SignerExpired". */
  code: string;
  /** Human-readable message that is safe to show in the UI. */
  message: string;
  /** Present when a Soroban contract returned a known error. */
  contractErrorName?: string;
};

/** Result of submitting a transaction. Routes return this instead of throwing. */
export type TransactionResult =
  | { success: true; hash: string; ledger?: number }
  | { success: false; error: ApiError; hash?: string };
