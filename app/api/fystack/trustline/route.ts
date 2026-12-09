import { NextRequest, NextResponse } from "next/server";

const USDC_ISSUER =
  "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

type TrustlineBody = {
  wallet_id: string;
};

export async function POST(request: NextRequest) {
  const session = request.cookies.get("wallet_session")?.value;

  if (!session) {
    return NextResponse.json(
      { error: "Fystack session is missing. Please connect first." },
      { status: 401 }
    );
  }

  const baseUrl = process.env.FYSTACK_SELF_HOSTED_URL;

  if (!baseUrl) {
    return NextResponse.json(
      { error: "Fystack server URL is not configured." },
      { status: 500 }
    );
  }

  let body: TrustlineBody;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request." },
      { status: 400 }
    );
  }

  if (
    typeof body.wallet_id !== "string" ||
    !body.wallet_id.trim()
  ) {
    return NextResponse.json(
      { error: "A valid wallet ID is required." },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetch(
      `${baseUrl.replace(/\/$/, "")}/api/v1/wallets/${encodeURIComponent(
        body.wallet_id
      )}/trustline`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `wallet_session=${session}`,
          "X-CSRF-Protection": "1",
        },
        body: JSON.stringify({
          code: "USDC",
          issuer: USDC_ISSUER,
        }),
        cache: "no-store",
      }
    );

    const data = await upstream.json().catch(() => ({
      error: "Fystack returned an invalid response.",
    }));

    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { error: "Could not connect to the Fystack trustline service." },
      { status: 502 }
    );
  }
}