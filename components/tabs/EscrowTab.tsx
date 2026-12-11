"use client";

import { useState } from "react";
import { fetchEscrowSummary, type EscrowSummary } from "@/lib/escrow-status";
import type { FystackWallet } from "@/lib/fystack-wallets";
import { EscrowProgress, EscrowStatusPanel } from "../escrow/EscrowStatusPanel";
import { EscrowActions } from "../escrow/EscrowActions";
import { CreateEscrowForm } from "../escrow/CreateEscrowForm";
import { Alert, Button, Card, Field, inputClass, Skeleton } from "../ui";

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
  const [checkedAt, setCheckedAt] = useState<number | null>(null);

  // Every fresh read of the escrow records when it happened.
  function showEscrow(next: EscrowSummary) {
    setEscrow(next);
    setCheckedAt(Date.now());
  }

  async function checkStatus() {
    const id = contractId.trim();

    if (!CONTRACT_ID_PATTERN.test(id)) {
      setError("Enter a valid escrow contract ID (starts with C, 56 characters).");
      return;
    }

    setLoading(true);
    setError("");

    try {
      showEscrow(await fetchEscrowSummary(id));
    } catch (err) {
      setEscrow(null);
      setError(err instanceof Error ? err.message : "Could not load the escrow.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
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
              aria-describedby="escrow-contract-hint"
              spellCheck={false}
              className={`${inputClass} min-w-0 flex-1 font-mono text-xs`}
            />
            <Button variant="secondary" icon={escrow ? "refresh" : "shield"} onClick={checkStatus} loading={loading}>
              {escrow ? "Refresh status" : "Check status"}
            </Button>
          </div>
          <p id="escrow-contract-hint" className="mt-1.5 text-[12px] text-slate-500">
            Starts with C, 56 characters. Prefilled with the demo escrow.
          </p>
        </Field>

        {error && <Alert tone="error">{error}</Alert>}

        {loading && !escrow && (
          <div className="space-y-4" aria-hidden="true">
            <div className="grid grid-cols-5 justify-items-center gap-2">
              {[0, 1, 2, 3, 4].map((step) => (
                <Skeleton key={step} className="h-8 w-8 rounded-full" />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          </div>
        )}

        {escrow && (
          <>
            <EscrowProgress escrow={escrow} checkedAt={checkedAt} />
            <EscrowActions
              key={escrow.contractId}
              escrow={escrow}
              wallets={wallets}
              onEscrowUpdated={showEscrow}
            />
            <EscrowStatusPanel escrow={escrow} />
          </>
        )}
      </Card>

      <Card
        id="create-escrow"
        icon="send"
        title="Create a new escrow"
        description="Deploy a single-release USDC escrow. Once deployed it appears above, ready to fund."
      >
        <CreateEscrowForm
          wallets={wallets}
          activeWalletId={activeWalletId}
          onDeployed={(deployed) => {
            setContractId(deployed.contractId);
            showEscrow(deployed);
            setError("");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      </Card>
    </div>
  );
}
