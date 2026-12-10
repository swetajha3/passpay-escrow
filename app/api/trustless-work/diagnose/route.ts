
import { NextRequest, NextResponse } from "next/server";
import { trustlessWork } from "@/lib/trustless-work";

export async function GET(request: NextRequest) {
  try {
    const contractId = request.nextUrl.searchParams
      .get("contractId")
      ?.trim();

    if (!contractId) {
      return NextResponse.json(
        { success: false, error: "Contract ID is required." },
        { status: 400 },
      );
    }

    const escrow = await trustlessWork.rest.getEscrow(contractId);

    return NextResponse.json({
      success: true,
      escrow,
      readOnly: true,
    });
  } catch (error) {
    console.error(
      "Escrow REST diagnostic error:",
      JSON.stringify((error as { body?: unknown } | null)?.body ?? error, null, 2),
    );

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Could not retrieve escrow details.",
      },
      { status: 500 },
    );
  }
}
