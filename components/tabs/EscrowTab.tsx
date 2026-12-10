"use client";

import { useState } from "react";
import { fetchEscrowSummary, type EscrowSummary } from "@/lib/escrow-status";
import type { FystackWallet } from "@/lib/fystack-wallets";
import { EscrowStatusPanel } from "../escrow/EscrowStatusPanel";
import { EscrowActions } from "../escrow/EscrowActions";
import { CreateEscrowForm } from "../escrow/CreateEscrowForm";
import { Alert, Button, Card, Field, inputClass } from "../ui";

// The demo escrow from the first end-to-end run (already released).
const DEFAULT_CONTRACT_ID =
  "CDJOK77LN6XC2ZD5NAF34T3T6JX3UA7THTKAGHXUC5AA3QFF3TIERRHY";

const CONTRACT_ID_PATTERN = /^C[A-Z2-7]{55}$/;

export function EscrowTab({
  wallets,
  activeWalletId,
}: {
  wallets: FystackWallet[];
  activeWalletId: string;
}) {
  const [contractId, setContractId] = useState(DEFAULT_CONTRACT_ID);
  const [escrow, setEscrow] = useState<EscrowSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function checkStatus() {
    const id = contractId.trim();

    if (!CONTRACT_ID_PATTERN.test(id)) {
      setError("Enter a valid escrow contract ID (starts with C, 56 characters).");
      return;
    }

    setLoading(true);
    setError("");

    try {
      setEscrow(await fetchEscrowSummary(id));
    } catch (err) {
      setEscrow(null);
      setError(err instanceof Error ? err.message : "Could not load the escrow.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card
        id="escrow-status"
        icon="shield"
        title="Escrow"
        description="Funds wait in a non-custodial Stellar escrow and unlock only when the milestone is approved. Checking status is read-only."
      >
        <Field id="escrow-contract-id" label="Escrow contract ID">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="escrow-contract-id"
              value={contractId}
              onChange={(e) => {
                setContractId(e.target.value);
                setEscrow(null);
              }}
              placeholder="C..."
              spellCheck={false}
              className={`${inputClass} min-w-0 flex-1 font-mono text-xs`}
            />
            <Button onClick={checkStatus} loading={loading}>
              {escrow ? "Refresh status" : "Check status"}
            </Button>
          </div>
        </Field>

        {error && <Alert tone="error">{error}</Alert>}

        {escrow && (
          <>
            <EscrowActions
              key={escrow.contractId}
              escrow={escrow}
              wallets={wallets}
              onEscrowUpdated={setEscrow}
            />
            <EscrowStatusPanel escrow={escrow} />
          </>
        )}
      </Card>

      <Card
        id="create-escrow"
        icon="lock"
        title="Create a new escrow"
        description="Deploy a single-release USDC escrow. Once deployed it appears above, ready to fund."
      >
        <CreateEscrowForm
          wallets={wallets}
          activeWalletId={activeWalletId}
          onDeployed={(deployed) => {
            setContractId(deployed.contractId);
            setEscrow(deployed);
            setError("");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      </Card>
    </div>
  );
}
