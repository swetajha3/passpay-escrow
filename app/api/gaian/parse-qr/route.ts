
import { NextRequest, NextResponse } from "next/server";
import { gaianRequest, normalizeGaianResponse } from "@/lib/gaian";

// Read-only: asks Gaian to decode a payment QR string. Moves no funds.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));

    const qrString =
      typeof body.qrString === "string" ? body.qrString.trim() : "";

    if (!qrString || qrString.length > 1024) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_REQUEST", message: "A valid qrString is required." } },
        { status: 400 },
      );
    }

    const country =
      typeof body.country === "string" && /^[A-Z]{2}$/.test(body.country)
        ? body.country
        : undefined;

    const result = await gaianRequest("POST", "/api/v2/parseQr", {
      body: { qrString, country },
    });
    const { status, body: out } = normalizeGaianResponse(result);

    if (!out.success) {
      console.error("Gaian parseQr error:", status, result.requestId, out.error?.code);
    }

    return NextResponse.json({ ...out, readOnly: true }, { status });
  } catch (error) {
    console.error("Gaian parseQr route error:", error);
    return NextResponse.json(
      { success: false, error: { code: "GAIAN_UNREACHABLE", message: "Could not reach Gaian." } },
      { status: 502 },
    );
  }
}
