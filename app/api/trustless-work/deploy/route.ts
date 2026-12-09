import { NextRequest, NextResponse } from "next/server";
import { trustlessWork } from "@/lib/trustless-work";

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();

    const result = await trustlessWork.rest.deployEscrow(
      payload,
      "single-release",
    );

    return NextResponse.json({
      success: true,
      unsignedXdr: result.unsignedXdr,
      txHash: result.txHash,
      contractId: result.contractId,
    });
  } catch (error) {
    console.error("Trustless Work deploy error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to prepare escrow deployment",
      },
      { status: 500 },
    );
  }
}