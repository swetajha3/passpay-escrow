
import { NextRequest, NextResponse } from "next/server";
import { trustlessWork } from "@/lib/trustless-work";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const amount = Number(body.amount);
    const contractId = String(body.contractId ?? "").trim();
    const signer = String(body.signer ?? "").trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { success: false, error: "Amount must be greater than zero." },
        { status: 400 }
      );
    }

    if (!contractId || !signer) {
      return NextResponse.json(
        { success: false, error: "Contract ID and signer are required." },
        { status: 400 }
      );
    }

    const result = await trustlessWork.rest.fundEscrow(
      {
        amount,
        contractId,
        signer,
      },
      "single-release"
    );

    return NextResponse.json({
      success: true,
      unsignedXdr: result.unsignedXdr,
      txHash: result.txHash,
    });
  } catch (error) {
    console.error("Trustless Work funding error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to prepare escrow funding transaction.",
      },
      { status: 500 }
    );
  }
}
