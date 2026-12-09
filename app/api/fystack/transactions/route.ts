import { NextRequest, NextResponse } from "next/server";

type PaymentBody = {
  wallet_id: string;
  to: string;
  amount: string;
  memo?: string;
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

  let body: PaymentBody;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payment request." },
      { status: 400 }
    );
  }

  if (
    typeof body.wallet_id !== "string" ||
    !body.wallet_id.trim() ||
    typeof body.to !== "string" ||
    !body.to.trim() ||
    typeof body.amount !== "string" ||
    !/^(?:0|[1-9]\d*)(?:\.\d{1,7})?$/.test(body.amount) ||
    Number(body.amount) <= 0
  ) {
    return NextResponse.json(
      { error: "A wallet, valid recipient address, and positive XLM amount are required." },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetch(
      `${baseUrl.replace(/\/$/, "")}/api/v1/transactions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": `wallet_session=${session}`,
          "X-CSRF-Protection": "1",
        },
        body: JSON.stringify({
          wallet_id: body.wallet_id,
          to: body.to,
          amount: body.amount,
          memo: body.memo ?? "",
          memo_type: body.memo ? "text" : "",
          asset_code: "XLM",
          asset_issuer: "",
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
      { error: "Could not connect to the Fystack transaction service." },
      { status: 502 }
    );
  }
}
