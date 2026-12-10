
import { NextResponse } from "next/server";
import { PasskeyKitErrorCode } from "passkey-kit";
import { PasskeyServer } from "passkey-kit/server";
import { MissingEnvError, requireEnv, stellarEnv } from "@/lib/env";
import type { TransactionResult } from "@/lib/types";

// Submits a passkey-signed transaction (e.g. smart-wallet deployment)
// through the fee-sponsoring relayer. Secrets stay on the server.
//
// Always responds with a TransactionResult:
//   { success: true, hash, ledger? }
//   { success: false, error: { code, message, contractErrorName? } }
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const signedTx = body?.signedTx;

  if (typeof signedTx !== "string" || !signedTx.trim()) {
    return NextResponse.json<TransactionResult>(
      {
        success: false,
        error: {
          code: "INVALID_REQUEST",
          message: "A signed transaction (signedTx) is required.",
        },
      },
      { status: 400 },
    );
  }

  let server: PasskeyServer;

  try {
    const { rpcUrl, networkPassphrase } = stellarEnv();
    const relayer = requireEnv("RELAYER_BASE_URL", "RELAYER_API_KEY");

    server = new PasskeyServer({
      rpcUrl,
      networkPassphrase,
      relayer: {
        baseUrl: relayer.RELAYER_BASE_URL,
        apiKey: relayer.RELAYER_API_KEY,
      },
    });
  } catch (error) {
    console.error("Passkey server configuration error:", error);

    return NextResponse.json<TransactionResult>(
      {
        success: false,
        error: {
          code: "SERVER_MISCONFIGURED",
          message:
            error instanceof MissingEnvError
              ? error.message
              : "Passkey server is not configured correctly.",
        },
      },
      { status: 500 },
    );
  }

  try {
    const result = await server.send(signedTx.trim());

    if (result.success) {
      return NextResponse.json<TransactionResult>({
        success: true,
        hash: result.hash,
        ledger: result.ledger,
      });
    }

    // Expected failure (simulation, relayer, contract error...).
    // passkey-kit never throws here; it returns a typed error.
    const failure = result.error;
    const contractErrorName =
      "contractErrorName" in failure &&
      typeof failure.contractErrorName === "string"
        ? failure.contractErrorName
        : undefined;

    console.error("Passkey submission failed:", failure.code, failure.message);

    return NextResponse.json<TransactionResult>(
      {
        success: false,
        hash: result.hash,
        error: {
          // Readable name, e.g. "SignerExpired" or "RELAYER_REQUEST_FAILED".
          code:
            contractErrorName ??
            PasskeyKitErrorCode[failure.code] ??
            String(failure.code),
          message: failure.message,
          contractErrorName,
        },
      },
      { status: 422 },
    );
  } catch (error) {
    // Unexpected failure (network, malformed XDR...).
    console.error("Passkey submission error:", error);

    return NextResponse.json<TransactionResult>(
      {
        success: false,
        error: {
          code: "SUBMISSION_ERROR",
          message: "The transaction could not be submitted.",
        },
      },
      { status: 502 },
    );
  }
}
