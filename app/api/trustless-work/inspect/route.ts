
import { NextRequest, NextResponse } from "next/server";
import {
  TransactionBuilder,
  Networks,
  Transaction,
  Address,
} from "@stellar/stellar-sdk";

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
