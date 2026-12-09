import { NextResponse } from "next/server";


export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (
      typeof body.email !== "string" ||
      typeof body.password !== "string" ||
      !body.email ||
      !body.password
    ) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const baseUrl = process.env.FYSTACK_SELF_HOSTED_URL;
    if (!baseUrl) {
      return NextResponse.json(
        { error: "Fystack server URL is not configured." },
        { status: 500 }
      );
    }

    const upstream = await fetch(
      `${baseUrl.replace(/\/$/, "")}/api/v1/auth/login`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Protection": "1",
        },
        body: JSON.stringify(body),
        cache: "no-store",
      }
    );

    const data = await upstream.json().catch(() => ({
      error: "Fystack returned an invalid response.",
    }));

    const response = NextResponse.json(data, {
      status: upstream.status,
    });

    for (const cookie of upstream.headers.getSetCookie()) {
      response.headers.append("Set-Cookie", cookie);
    }

    return response;
  } catch {
    return NextResponse.json(
      { error: "Could not connect to the Fystack server." },
      { status: 502 }
    );
  }
}
