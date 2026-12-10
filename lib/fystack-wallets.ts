
// Browser-safe helpers for the logged-in user's Fystack MPC wallets.
// All calls go through our own /api routes; no secrets here.

export type FystackWallet = {
  id: string;
  name: string;
  chain: string;
  address: string;
  status: string;
};

export type WalletBalance = {
  xlm: string;
  usdc: string | null;
  activated: boolean;
};

export class FystackLoginRequiredError extends Error {
  constructor() {
    super("Log in to Fystack to load your wallets.");
    this.name = "FystackLoginRequiredError";
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function extractWalletList(data: any): any[] {
  if (Array.isArray(data)) return data;
  const candidates = [data?.data?.wallets, data?.wallets, data?.data];
  return candidates.find(Array.isArray) ?? [];
}

/** Loads the user's ready Stellar wallets from the Fystack backend. */
export async function loadFystackWallets(): Promise<FystackWallet[]> {
  const response = await fetch("/api/fystack/wallets", { cache: "no-store" });
  const data = await response.json().catch(() => ({}));

  if (response.status === 401) {
    throw new FystackLoginRequiredError();
  }

  if (!response.ok) {
    throw new Error(data?.error || "Could not load Fystack wallets.");
  }

  return extractWalletList(data)
    .map((w: any) => ({
      id: typeof w?.id === "string" ? w.id : "",
      name: typeof w?.name === "string" && w.name ? w.name : "Wallet",
      chain: typeof w?.chain === "string" ? w.chain : "",
      address: typeof w?.address === "string" ? w.address : "",
      status: typeof w?.status === "string" ? w.status : "",
    }))
    .filter(
      (w) =>
        w.id &&
        w.address.startsWith("G") &&
        (!w.chain || w.chain === "stellar") &&
        (!w.status || w.status === "ready"),
    );
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Reads XLM and testnet USDC balances for one address (read-only). */
export async function fetchWalletBalance(
  address: string,
): Promise<WalletBalance> {
  const response = await fetch(
    `/api/fystack-balance?address=${encodeURIComponent(address)}`,
    { cache: "no-store" },
  );
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data?.error || "Could not fetch balance.");
  }

  return {
    xlm: data.balance ?? "0",
    usdc: data.usdcBalance ?? null,
    activated: data.activated !== false,
  };
}
