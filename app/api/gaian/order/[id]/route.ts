
import { NextRequest, NextResponse } from "next/server";
import {
  GAIAN_ID_PATTERN,
  gaianRequest,
  normalizeGaianResponse,
} from "@/lib/gaian";

// Read-only order status for polling: GET /api/gaian/order/{orderId}
export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/gaian/order/[id]">,
) {
  const { id } = await ctx.params;

  if (!GAIAN_ID_PATTERN.test(id)) {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_REQUEST", message: "Invalid order ID." } },
      { status: 400 },
    );
  }

  try {
    const result = await gaianRequest("GET", `/api/v2/orders/${id}`);
    const { status, body } = normalizeGaianResponse(result);
    return NextResponse.json({ ...body, readOnly: true }, { status });
  } catch (error) {
    console.error("Gaian order status route error:", error);
    return NextResponse.json(
      { success: false, error: { code: "GAIAN_UNREACHABLE", message: "Could not reach Gaian." } },
      { status: 502 },
    );
  }
}
