
import { NextRequest, NextResponse } from "next/server";
import { trustlessWork } from "@/lib/trustless-work";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const contractId =
      typeof body.contractId === "string" ? body.contractId.trim() : "";

    const releaseSigner =
      typeof body.releaseSigner === "string"
        ? body.releaseSigner.trim()
        : "";

    if (!contractId || !releaseSigner) {
      return NextResponse.json(
        {
          success: false,
          error: "Contract ID and release signer are required.",
        },
        { status: 400 },
      );
    }

    const result = await trustlessWork.rest.releaseFunds(
      {
        contractId,
        releaseSigner,
      },
      "single-release",
    );

    return NextResponse.json({
      success: true,
      ...result,
      signed: false,
      submitted: false,
    });
  } catch (error) {
    console.error(
      "Release transaction preparation error:",
      JSON.stringify((error as { body?: unknown } | null)?.body ?? error, null, 2),
    );

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Could not prepare release transaction.",
      },
      { status: 500 },
    );
  }
}
