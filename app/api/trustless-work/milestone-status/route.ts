
import { NextRequest, NextResponse } from "next/server";
import { trustlessWork } from "@/lib/trustless-work";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const contractId =
      typeof body.contractId === "string" ? body.contractId.trim() : "";

    const serviceProvider =
      typeof body.serviceProvider === "string"
        ? body.serviceProvider.trim()
        : "";

    const index = body.index;
    const evidence =
      typeof body.evidence === "string" ? body.evidence.trim() : "";

    if (!contractId || !serviceProvider || !Number.isInteger(index) || index < 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Contract ID, service provider, and a valid milestone index are required.",
        },
        { status: 400 },
      );
    }

    const result = await trustlessWork.rest.changeMilestoneStatus(
      {
        contractId,
        serviceProvider,
        updates: [
          {
            index,
            newStatus: "For Review",
            ...(evidence ? { newEvidence: evidence } : {}),
          },
        ],
      },
      "single-release",
    );

    return NextResponse.json({
      success: true,
      ...result,
      readOnly: false,
      signed: false,
      submitted: false,
    });
  } catch (error) {
    console.error(
      "Milestone status preparation error:",
      JSON.stringify((error as { body?: unknown } | null)?.body ?? error, null, 2),
    );

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Could not prepare milestone status transaction.",
      },
      { status: 500 },
    );
  }
}
