"use client";

import { useState } from "react";
import { fetchEscrowSummary, type EscrowSummary } from "@/lib/escrow-status";
import type { FystackWallet } from "@/lib/fystack-wallets";
import { EscrowStatusPanel } from "../escrow/EscrowStatusPanel";
import { EscrowActions } from "../escrow/EscrowActions";
import { CreateEscrowForm } from "../escrow/CreateEscrowForm";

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
      <section
        aria-labelledby="escrow-status-heading"
        className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5"
      >
        <div>
          <h2 id="escrow-status-heading" className="text-lg font-semibold">
            Escrow
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Funds wait in a non-custodial Stellar escrow and unlock only when
            the milestone is approved. Checking status is read-only.
          </p>
        </div>

        <div>
          <label htmlFor="escrow-contract-id" className="mb-2 block text-sm font-medium">
            Escrow contract ID
          </label>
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
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 font-mono text-xs text-white outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={checkStatus}
              disabled={loading}
              className="rounded-lg bg-blue-600 px-4 py-3 font-semibold transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Checking..." : escrow ? "Refresh status" : "Check status"}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
            {error}
          </p>
        )}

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
      </section>

      <section
        aria-labelledby="create-escrow-heading"
        className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5"
      >
        <div>
          <h2 id="create-escrow-heading" className="text-lg font-semibold">
            Create a new escrow
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Deploy a single-release USDC escrow. After it is deployed it
            appears above, ready to fund.
          </p>
        </div>
        <CreateEscrowForm
          wallets={wallets}
          activeWalletId={activeWalletId}
          onDeployed={(deployed) => {
            setContractId(deployed.contractId);
            setEscrow(deployed);
            setError("");
          }}
        />
      </section>
    </div>
  );
}
