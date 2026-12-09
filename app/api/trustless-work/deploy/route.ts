
import { NextResponse } from "next/server";
import { trustlessWork } from "@/lib/trustless-work";

export async function POST(request: Request) {
  try {
    const payload = await request.json();

    const validString = (value: unknown) =>
      typeof value === "string" && value.trim().length > 0;

    const validAddressList = (value: unknown) =>
      Array.isArray(value) &&
      value.length > 0 &&
      value.every(validString);

    const validRoles =
      payload.roles &&
      validAddressList(payload.roles.approvers) &&
      validAddressList(payload.roles.serviceProviders) &&
      validString(payload.roles.platform) &&
      validAddressList(payload.roles.releaseSigners) &&
      validAddressList(payload.roles.disputeResolvers) &&
      validString(payload.roles.receiver) &&
      validString(payload.roles.admin) &&
      (payload.roles.observers === undefined ||
        (Array.isArray(payload.roles.observers) &&
          payload.roles.observers.every(validString)));

    const validMilestones =
      Array.isArray(payload.milestones) &&
      payload.milestones.length > 0 &&
      payload.milestones.every(
        (milestone: {
          description?: unknown;
          approvalsTarget?: unknown;
        }) =>
          validString(milestone.description) &&
          Number.isInteger(milestone.approvalsTarget) &&
          Number(milestone.approvalsTarget) > 0
      );

    const validTrustline =
      payload.trustline &&
      validString(payload.trustline.contractId) &&
      validString(payload.trustline.symbol);

    const validPayload =
      validString(payload.signer) &&
      validString(payload.engagementId) &&
      validString(payload.title) &&
      validString(payload.description) &&
      validRoles &&
      validMilestones &&
      validTrustline &&
      Number.isFinite(payload.amount) &&
      payload.amount > 0 &&
      Number.isFinite(payload.platformFee) &&
      payload.platformFee >= 0;

    if (!validPayload) {
      return NextResponse.json(
        { error: "Invalid escrow deployment payload." },
        { status: 400 }
      );
    }

    const result = await trustlessWork.rest.deployEscrow(
      payload,
      "single-release"
    );

    return NextResponse.json({
      success: true,
      unsignedXdr: result.unsignedXdr,
      txHash: result.txHash,
      contractId: result.contractId,
    });
  } catch (error) {
    console.error("Escrow deployment error:", error);

    return NextResponse.json(
      { error: "Could not prepare escrow deployment." },
      { status: 500 }
    );
  }
}
