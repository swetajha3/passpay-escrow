
import { NextRequest, NextResponse } from "next/server";
import {
  TransactionBuilder,
  Networks,
  Transaction,
  Address,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";

// Convert decoded contract arguments into JSON-safe values for review:
// bigint -> decimal string, bytes -> hex, with a depth limit.
function toJsonSafe(value: unknown, depth = 0): unknown {
  if (depth > 6) return "…";
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Uint8Array) {
    return `0x${Buffer.from(value).toString("hex")}`;
  }
  if (Array.isArray(value)) {
    return value.map((item) => toJsonSafe(item, depth + 1));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        toJsonSafe(item, depth + 1),
      ]),
    );
  }
  return value;
}

function decodeArg(arg: xdr.ScVal): unknown {
  try {
    return toJsonSafe(scValToNative(arg));
  } catch {
    return { undecoded: arg.switch().name };
  }
}

export async function POST(request: NextRequest) {
  try {
    const { unsignedXdr } = await request.json();

    if (typeof unsignedXdr !== "string" || !unsignedXdr.trim()) {
      return NextResponse.json(
        { error: "unsignedXdr is required" },
        { status: 400 },
      );
    }

    const parsed = TransactionBuilder.fromXDR(
      unsignedXdr,
      process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ||
        Networks.TESTNET,
    );

    if (!(parsed instanceof Transaction)) {
      return NextResponse.json(
        {
          error: "Expected a regular transaction, not a fee-bump transaction.",
        },
        { status: 400 },
      );
    }

    const operations = parsed.operations.map((operation, index) => {
      const details: {
        index: number;
        type: string;
        hostFunctionType?: string;
        functionName?: string;
        contractAddress?: string;
        args?: unknown[];
        authEntries: number;
        credentials: string[];
      } = {
        index,
        type: operation.type,
        authEntries: 0,
        credentials: [],
      };

      if (operation.type === "invokeHostFunction") {
        const hostFunction = operation.func;
        details.hostFunctionType = hostFunction.switch().name;
        details.authEntries = operation.auth?.length ?? 0;
        details.credentials = (operation.auth ?? []).map(
          (entry: any) => entry.credentials().switch().name,
        );

        if (
          details.hostFunctionType === "hostFunctionTypeInvokeContract"
        ) {
          details.functionName =
            hostFunction.invokeContract().functionName().toString();
          // contractAddress() returns a raw xdr.ScAddress; Address converts
          // it to the human-readable C... StrKey form.
          details.contractAddress = Address.fromScAddress(
            hostFunction.invokeContract().contractAddress(),
          ).toString();
          details.args = hostFunction.invokeContract().args().map(decodeArg);
        }
      }

      return details;
    });

    return NextResponse.json({
      success: true,
      network: "Stellar Testnet",
      envelopeType: "envelopeTypeTx",
      sourceAccount: parsed.source,
      fee: parsed.fee,
      sequence: parsed.sequence,
      operationCount: operations.length,
      operations,
      readOnly: true,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Could not inspect the unsigned transaction XDR",
        details:
          error instanceof Error ? error.message : "Unknown error",
      },
      { status: 400 },
    );
  }
}
