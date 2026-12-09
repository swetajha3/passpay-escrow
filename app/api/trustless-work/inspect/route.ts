
import { NextRequest, NextResponse } from "next/server";
import { TransactionBuilder, Networks } from "@stellar/stellar-sdk";

export async function POST(request: NextRequest) {
  try {
    const { unsignedXdr } = await request.json();

    if (typeof unsignedXdr !== "string" || !unsignedXdr.trim()) {
      return NextResponse.json(
        { error: "unsignedXdr is required" },
        { status: 400 },
      );
    }

    const transaction = TransactionBuilder.fromXDR(
      unsignedXdr,
      process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ||
        Networks.TESTNET,
    );

    const envelope = transaction.toEnvelope();
    const envelopeType = envelope.switch().name;

    if (envelopeType !== "envelopeTypeTx") {
      return NextResponse.json(
        {
          error: "Expected a regular transaction, not a fee-bump transaction",
          envelopeType,
        },
        { status: 400 },
      );
    }

    const regularTransaction = transaction as import("@stellar/stellar-sdk").Transaction;

    const operations = regularTransaction.operations.map((operation, index) => {
      const details = {
        index,
        type: operation.type,
        authEntries: 0,
        credentials: [] as string[],
      };

      if (operation.type === "invokeHostFunction") {
        const authEntries = operation.auth ?? [];
        details.authEntries = authEntries.length;
        details.credentials = authEntries.map(
          (entry) => entry.credentials().switch().name,
        );
      }

      return details;
    });

    return NextResponse.json({
      success: true,
      network: "Stellar Testnet",
      envelopeType,
      sourceAccount: regularTransaction.source,
      fee: regularTransaction.fee,
      sequence: regularTransaction.sequence,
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
