
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const address = process.env.FYSTACK_STELLAR_WALLET_ADDRESS;

    if (!address) {
      return NextResponse.json(
        { error: "Fystack wallet address is missing." },
        { status: 500 }
      );
    }

    const response = await fetch(
      `https://horizon-testnet.stellar.org/accounts/${address}`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: "Could not fetch Stellar wallet details." },
        { status: response.status }
      );
    }

    const account = await response.json();

    const xlmBalance = account.balances.find(
      (balance: { asset_type: string }) =>
        balance.asset_type === "native"
    );

    // Testnet USDC (Circle) issuer, the asset used by the escrow.
    const usdcBalance = account.balances.find(
      (balance: { asset_code?: string; asset_issuer?: string }) =>
        balance.asset_code === "USDC" &&
        balance.asset_issuer ===
          "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
    );

    return NextResponse.json({
      address,
      balance: xlmBalance?.balance ?? "0",
      asset: "XLM",
      usdcBalance: usdcBalance?.balance ?? null,
    });
  } catch (error) {
    console.error("Fystack balance error:", error);

    return NextResponse.json(
      { error: "Failed to fetch wallet balance." },
      { status: 500 }
    );
  }
}
