
import { NextRequest, NextResponse } from "next/server";
import {
  GAIAN_ID_PATTERN,
  gaianRequest,
  normalizeGaianResponse,
} from "@/lib/gaian";

// Places an order from a quote. Gaian returns an UNSIGNED Stellar
// transaction; nothing is signed or submitted here.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const quoteId = typeof body.quoteId === "string" ? body.quoteId.trim() : "";

    if (!GAIAN_ID_PATTERN.test(quoteId)) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_REQUEST", message: "A valid quoteId is required." } },
        { status: 400 },
      );
    }

    // Pay in USDC (sourceAsset omitted); XLM payment is not supported here.
    const result = await gaianRequest("POST", "/api/v2/orders", {
      body: { quoteId },
    });
    const { status, body: out } = normalizeGaianResponse(result);

    if (!out.success) {
      console.error("Gaian order error:", status, result.requestId, out.error?.code);
    }

    return NextResponse.json(out, { status });
  } catch (error) {
    console.error("Gaian order route error:", error);
    return NextResponse.json(
      { success: false, error: { code: "GAIAN_UNREACHABLE", message: "Could not reach Gaian." } },
      { status: 502 },
    );
  }
}
