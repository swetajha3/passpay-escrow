import { NextResponse } from "next/server";

export async function GET() {
  try {
    const response = await fetch(
      `${process.env.TRUSTLESS_WORK_API_URL}/health`,
      {
        headers: {
          "x-api-key": process.env.TRUSTLESS_WORK_API_KEY!,
        },
        cache: "no-store",
      }
    );

    const result = await response.text();

    return NextResponse.json({
      status: response.status,
      data: result,
    });
  } catch (error) {
    console.error("Trustless Work connection error:", error);

    return NextResponse.json(
      { error: "Could not connect to Trustless Work." },
      { status: 500 }
    );
  }
}