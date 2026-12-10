
import { NextRequest, NextResponse } from "next/server";
import { StrKey } from "@stellar/stellar-sdk";
import { gaianRequest, normalizeGaianResponse } from "@/lib/gaian";

// Stellar is chainId 148 on Gaian and settles in USDC only.
const STELLAR_CHAIN_ID = 148;

const invalid = (message: string) =>
  NextResponse.json(
    { success: false, error: { code: "INVALID_REQUEST", message } },
    { status: 400 },
  );

// Creates a 120-second quote for paying a QR in local currency with USDC.
// Moves no funds.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));

    const qrString = typeof body.qrString === "string" ? body.qrString.trim() : "";
    const amount = Number(body.amount);
    const fromAddress =
      typeof body.fromAddress === "string" ? body.fromAddress.trim() : "";

    if (!qrString || qrString.length > 1024) return invalid("A valid qrString is required.");
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1e12) {
      return invalid("Enter a positive payment amount.");
    }
    if (!StrKey.isValidEd25519PublicKey(fromAddress)) {
      return invalid("fromAddress must be the paying Stellar account (G...).");
    }

    const result = await gaianRequest("POST", "/api/v2/quote", {
      body: {
        qrString,
        amount,
        chainId: STELLAR_CHAIN_ID,
        settlementCurrency: "USDC",
        // The deposit must come from this account.
        fromAddress,
      },
    });
    const { status, body: out } = normalizeGaianResponse(result);

    if (!out.success) {
      console.error("Gaian quote error:", status, result.requestId, out.error?.code);
    }

    return NextResponse.json(out, { status });
  } catch (error) {
    console.error("Gaian quote route error:", error);
    return NextResponse.json(
      { success: false, error: { code: "GAIAN_UNREACHABLE", message: "Could not reach Gaian." } },
      { status: 502 },
    );
  }
}
