
import { NextRequest, NextResponse } from "next/server";
import { trustlessWork } from "@/lib/trustless-work";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const contractId =
      typeof body.contractId === "string" ? body.contractId.trim() : "";

    const approver =
      typeof body.approver === "string" ? body.approver.trim() : "";

    const milestoneIndexes = body.milestoneIndexes;

    if (
      !contractId ||
      !approver ||
      !Array.isArray(milestoneIndexes) ||
      milestoneIndexes.length === 0 ||
      !milestoneIndexes.every(
        (index: unknown) => Number.isInteger(index) && (index as number) >= 0,
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Contract ID, approver, and valid milestone indexes are required.",
        },
        { status: 400 },
      );
    }

    const result = await trustlessWork.rest.approveMilestones(
      {
        contractId,
        approver,
        milestoneIndexes,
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
      "Milestone approval preparation error:",
      JSON.stringify((error as { body?: unknown } | null)?.body ?? error, null, 2),
    );

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Could not prepare milestone approval transaction.",
      },
      { status: 500 },
    );
  }
}
