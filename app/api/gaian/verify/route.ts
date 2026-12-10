
import { NextRequest, NextResponse } from "next/server";
import {
  GAIAN_ID_PATTERN,
  gaianRequest,
  normalizeGaianResponse,
} from "@/lib/gaian";

// Tells Gaian which Stellar transaction paid an order.
// Gaian answers 200 even when not verified yet: branch on data.status
// (0 pending, 1 verified, 2 failed).
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
    const transactionHash =
      typeof body.transactionHash === "string" ? body.transactionHash.trim() : "";

    if (!GAIAN_ID_PATTERN.test(orderId) || !/^[0-9a-fA-F]{64}$/.test(transactionHash)) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "INVALID_REQUEST", message: "A valid orderId and Stellar transactionHash are required." },
        },
        { status: 400 },
      );
    }

    const result = await gaianRequest("POST", `/api/v2/orders/${orderId}/verify`, {
      body: { transactionHash },
    });
    const { status, body: out } = normalizeGaianResponse(result);

    if (!out.success) {
      console.error("Gaian verify error:", status, result.requestId, out.error?.code);
    }

    return NextResponse.json(out, { status });
  } catch (error) {
    console.error("Gaian verify route error:", error);
    return NextResponse.json(
      { success: false, error: { code: "GAIAN_UNREACHABLE", message: "Could not reach Gaian." } },
      { status: 502 },
    );
  }
}
