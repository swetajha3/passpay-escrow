
import { NextRequest, NextResponse } from "next/server";
import { gaianRequest } from "@/lib/gaian";

// Read-only: asks Gaian to decode a payment QR string. Moves no funds.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));

    const qrString =
      typeof body.qrString === "string" ? body.qrString.trim() : "";

    if (!qrString || qrString.length > 1024) {
      return NextResponse.json(
        { success: false, error: "A valid qrString is required." },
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

    if (!result.ok) {
      console.error(
        "Gaian parseQr error:",
        result.status,
        result.requestId,
        JSON.stringify(result.body),
      );
    }

    return NextResponse.json(
      {
        success: result.ok,
        gaianRequestId: result.requestId,
        ...(result.ok
          ? { result: result.body }
          : { error: "Gaian could not parse the QR code.", gaian: result.body }),
        readOnly: true,
      },
      { status: result.ok ? 200 : result.status },
    );
  } catch (error) {
    console.error("Gaian parseQr route error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Could not reach Gaian.",
      },
      { status: 502 },
    );
  }
}
