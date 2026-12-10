
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const session = request.cookies.get("wallet_session")?.value;

  if (!session) {
    return NextResponse.json(
      { error: "Fystack session is missing. Please log in first." },
      { status: 401 },
    );
  }

  const baseUrl = process.env.FYSTACK_SELF_HOSTED_URL;

  if (!baseUrl) {
    return NextResponse.json(
      { error: "Fystack server URL is not configured." },
      { status: 500 },
    );
  }

  try {
    const body = await request.json();

    if (
      typeof body.walletId !== "string" ||
      !body.walletId.trim() ||
      typeof body.unsignedXdr !== "string" ||
      !body.unsignedXdr.trim()
    ) {
      return NextResponse.json(
        { error: "Wallet ID and unsigned XDR are required." },
        { status: 400 },
      );
    }

    const upstream = await fetch(
      `${baseUrl.replace(/\/$/, "")}/api/v1/escrow/validate`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `wallet_session=${session}`,
          "X-CSRF-Protection": "1",
        },
        body: JSON.stringify({
          walletId: body.walletId,
          unsignedXdr: body.unsignedXdr,
        }),
        cache: "no-store",
      },
    );

    const data = await upstream.json().catch(() => ({
      error: "Fystack returned an invalid response.",
    }));

    return NextResponse.json(data, { status: upstream.status });
  } catch (error) {
    console.error("Escrow validation proxy error:", error);

    return NextResponse.json(
      { error: "Could not validate the escrow transaction." },
      { status: 502 },
    );
  }
}
