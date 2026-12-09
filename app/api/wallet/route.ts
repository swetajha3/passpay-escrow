
import { NextResponse } from "next/server";
import { PasskeyServer } from "passkey-kit/server";

export async function POST(request: Request) {
  try {
    const { signedTx } = await request.json();

    if (!signedTx || typeof signedTx !== "string") {
      return NextResponse.json(
        { error: "A valid signed transaction is required." },
        { status: 400 }
      );
    }

    const server = new PasskeyServer({
      rpcUrl: process.env.NEXT_PUBLIC_STELLAR_RPC_URL!,
      networkPassphrase:
        process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE!,
      relayer: {
        baseUrl: process.env.RELAYER_BASE_URL!,
        apiKey: process.env.RELAYER_API_KEY!,
      },
    });

    const result = await server.send(signedTx);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      hash: result.hash,
    });
  } catch (error) {
    console.error("Wallet deployment error:", error);

    return NextResponse.json(
      { error: "Wallet deployment failed." },
      { status: 500 }
    );
  }
}
