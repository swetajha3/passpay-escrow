
import { NextRequest, NextResponse } from "next/server";
import { StrKey } from "@stellar/stellar-sdk";

// Testnet USDC (Circle) issuer, the asset used by the escrow.
const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

// Read-only balance lookup on Stellar testnet Horizon.
// GET /api/fystack-balance?address=G...  (defaults to the env wallet)
export async function GET(request: NextRequest) {
  try {
    const address =
      request.nextUrl.searchParams.get("address")?.trim() ||
      process.env.FYSTACK_STELLAR_WALLET_ADDRESS;

    if (!address) {
      return NextResponse.json(
        { error: "Fystack wallet address is missing." },
        { status: 500 },
      );
    }

    if (!StrKey.isValidEd25519PublicKey(address)) {
      return NextResponse.json(
        { error: "Invalid Stellar account address." },
        { status: 400 },
      );
    }

    const response = await fetch(
      `https://horizon-testnet.stellar.org/accounts/${address}`,
      { cache: "no-store", signal: AbortSignal.timeout(15_000) },
    );

    // A brand-new account does not exist on-chain until it holds XLM.
    if (response.status === 404) {
      return NextResponse.json({
        address,
        balance: "0",
        asset: "XLM",
        usdcBalance: null,
        activated: false,
      });
    }

    if (!response.ok) {
      return NextResponse.json(
        { error: "Could not fetch Stellar wallet details." },
        { status: 502 },
      );
    }

    const account = await response.json();

    const xlmBalance = account.balances.find(
      (balance: { asset_type: string }) => balance.asset_type === "native",
    );

    const usdcBalance = account.balances.find(
      (balance: { asset_code?: string; asset_issuer?: string }) =>
        balance.asset_code === "USDC" && balance.asset_issuer === USDC_ISSUER,
    );

    return NextResponse.json({
      address,
      balance: xlmBalance?.balance ?? "0",
      asset: "XLM",
      usdcBalance: usdcBalance?.balance ?? null,
      activated: true,
    });
  } catch (error) {
    console.error("Fystack balance error:", error);

    return NextResponse.json(
      { error: "Failed to fetch wallet balance." },
      { status: 500 },
    );
  }
}
