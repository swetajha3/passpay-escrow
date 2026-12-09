import { NextRequest, NextResponse } from "next/server";


export async function GET(request: NextRequest) {
  const session = request.cookies.get("wallet_session")?.value;

  if (!session) {
    return NextResponse.json(
      { error: "Fystack session is missing. Please log in first." },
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

  try {
    const upstream = await fetch(
      `${baseUrl.replace(/\/$/, "")}/api/v1/wallets`,
      {
        headers: {
          Cookie: `wallet_session=${session}`,
        },
        cache: "no-store",
      }
    );

    const data = await upstream.json().catch(() => ({
      error: "Fystack returned an invalid response.",
    }));

    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { error: "Could not connect to the Fystack server." },
      { status: 502 }
    );
  }
}
