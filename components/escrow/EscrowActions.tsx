"use client";

import { useState } from "react";
import {
  ACTIONS,
  allowedSigners,
  nextAction,
  precheck,
  verifyInspection,
  type EscrowActionKind,
  type InspectionCheck,
} from "@/lib/escrow-actions";
import {
  explorerTxUrl,
  fetchEscrowSummary,
  type EscrowSummary,
} from "@/lib/escrow-status";
import type { FystackWallet } from "@/lib/fystack-wallets";
import { shortAddress } from "../CopyButton";

type Phase =
  | "idle"
  | "preparing"
  | "review"
  | "signing"
  | "confirming"
  | "done";

type Prepared = {
  kind: EscrowActionKind;
  signer: FystackWallet;
  unsignedXdr: string;
  txHash: string;
  checks: InspectionCheck[];
  escrow: EscrowSummary;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
function unwrap(data: any): any {
  return data?.data?.data ?? data?.data ?? data;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const ROUTES: Record<EscrowActionKind, string> = {
  fund: "/api/trustless-work/fund",
  milestone: "/api/trustless-work/milestone-status",
  approve: "/api/trustless-work/approve",
  release: "/api/trustless-work/release",
};

function requestBody(
  kind: EscrowActionKind,
  escrow: EscrowSummary,
  signer: string,
  evidence: string,
) {
  switch (kind) {
    case "fund":
      return { contractId: escrow.contractId, signer, amount: Number(escrow.amount) };
    case "milestone":
      return {
        contractId: escrow.contractId,
        serviceProvider: signer,
        index: 0,
        evidence,
      };
    case "approve":
      return { contractId: escrow.contractId, approver: signer, milestoneIndexes: [0] };
    case "release":
      return { contractId: escrow.contractId, releaseSigner: signer };
  }
}

export function EscrowActions({
  escrow,
  wallets,
  onEscrowUpdated,
}: {
  escrow: EscrowSummary;
  wallets: FystackWallet[];
  onEscrowUpdated: (escrow: EscrowSummary) => void;
}) {
  const kind = nextAction(escrow);
  const [chosenSignerId, setChosenSignerId] = useState("");
  const [evidence, setEvidence] = useState("Work delivered as agreed");
  const [phase, setPhase] = useState<Phase>("idle");
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [progress, setProgress] = useState("");
  const [resultHash, setResultHash] = useState("");

  if (!kind) {
    return (
      <div className="rounded-lg border border-green-600/50 bg-green-600/10 p-4 text-sm text-green-200">
        This escrow has completed its lifecycle. Funds were released to the
        receiver.
      </div>
    );
  }

  const config = ACTIONS[kind];
  const allowed = allowedSigners(kind, escrow);
  const eligible = allowed.length
    ? wallets.filter((w) => allowed.includes(w.address))
    : wallets;
  const signer =
    eligible.find((w) => w.id === chosenSignerId) ?? eligible[0] ?? null;
  const busy = phase === "preparing" || phase === "signing" || phase === "confirming";

  function reset() {
    setPhase("idle");
    setPrepared(null);
    setProblems([]);
    setProgress("");
  }

  async function prepare() {
    if (!kind || !signer) return;

    setPhase("preparing");
    setProblems([]);
    setPrepared(null);
    setResultHash("");

    try {
      // 1. Re-check live escrow state; never act on stale data.
      setProgress("Checking the latest escrow state...");
      const fresh = await fetchEscrowSummary(escrow.contractId);
      onEscrowUpdated(fresh);

      if (nextAction(fresh) !== kind) {
        throw new Error("The escrow changed. Review the new status and try again.");
      }

      const blockers = precheck(kind, fresh, signer.address);
      if (kind === "milestone" && !evidence.trim()) {
        blockers.push("Describe the completed work as evidence.");
      }
      if (blockers.length) {
        setProblems(blockers);
        setPhase("idle");
        setProgress("");
        return;
      }

      // 2. Prepare the unsigned transaction with Trustless Work.
      setProgress("Preparing the unsigned transaction...");
      const prepRes = await fetch(ROUTES[kind], {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          requestBody(kind, fresh, signer.address, evidence.trim()),
        ),
      });
      const prepJson = await prepRes.json().catch(() => ({}));
      if (!prepRes.ok || prepJson.success === false || !prepJson.unsignedXdr) {
        throw new Error(prepJson.error || "Could not prepare the transaction.");
      }
      const unsignedXdr: string = prepJson.unsignedXdr;

      // 3. Fystack checks the wallet owns and can sign this transaction.
      setProgress("Validating with Fystack...");
      const valRes = await fetch("/api/escrow/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletId: signer.id, unsignedXdr }),
      });
      const validation = unwrap(await valRes.json().catch(() => ({})));
      if (!valRes.ok || validation?.valid !== true) {
        throw new Error(validation?.error || "Fystack validation failed.");
      }

      // 4. Decode the transaction and compare it with what we expect.
      setProgress("Inspecting the transaction...");
      const insRes = await fetch("/api/trustless-work/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unsignedXdr }),
      });
      const inspected = await insRes.json().catch(() => ({}));
      if (!insRes.ok || inspected.success !== true) {
        throw new Error(inspected.error || "Transaction inspection failed.");
      }

      setPrepared({
        kind,
        signer,
        unsignedXdr,
        txHash: prepJson.txHash ?? "",
        checks: verifyInspection(kind, inspected, fresh, signer.address),
        escrow: fresh,
      });
      setPhase("review");
      setProgress("");
    } catch (error) {
      // Never leave a half-prepared transaction signable.
      setPrepared(null);
      setPhase("idle");
      setProgress("");
      setProblems([
        error instanceof Error ? error.message : "Preparation failed.",
      ]);
    }
  }

  async function sign() {
    if (!prepared || prepared.checks.some((c) => !c.ok)) return;

    const action = ACTIONS[prepared.kind];
    const confirmed = window.confirm(
      `Authorize an MPC signature and submit this transaction?\n\n` +
        `Action: ${action.title}\n${action.describe(prepared.escrow)}\n\n` +
        `Signing wallet: ${prepared.signer.address}\n` +
        `Escrow: ${prepared.escrow.contractId}\n` +
        `Network: Stellar Testnet`,
    );
    if (!confirmed) return;

    setPhase("signing");
    setProblems([]);

    try {
      setProgress("Requesting Fystack MPC signature...");
      const signRes = await fetch("/api/escrow/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletId: prepared.signer.id,
          unsignedXdr: prepared.unsignedXdr,
        }),
      });
      let result = unwrap(await signRes.json().catch(() => ({})));
      if (!signRes.ok || result?.status === "error") {
        throw new Error(result?.error || "MPC signing failed.");
      }

      const requestId: string = result?.id ?? "";
      let hash: string = result?.hash ?? "";

      // Poll until the signed transaction is submitted (or fails).
      for (let i = 0; result?.status !== "submitted" && i < 40; i++) {
        if (!requestId) throw new Error("Fystack did not return a signing request ID.");
        setProgress(`Waiting for MPC signature... (${result?.status ?? "pending"})`);
        await sleep(3000);
        const statusRes = await fetch(
          `/api/escrow/sign-status?id=${encodeURIComponent(requestId)}`,
          { cache: "no-store" },
        );
        result = unwrap(await statusRes.json().catch(() => ({})));
        if (!statusRes.ok || result?.status === "error") {
          throw new Error(result?.error || "Signing failed.");
        }
        hash = result?.hash || hash;
      }

      if (result?.status !== "submitted") {
        throw new Error("Signing is taking too long. Check the status again shortly.");
      }

      setResultHash(hash);

      // "submitted" is not confirmation: wait for the escrow to change.
      setPhase("confirming");
      for (let i = 0; i < 20; i++) {
        setProgress("Submitted. Waiting for on-chain confirmation...");
        await sleep(4000);
        const fresh = await fetchEscrowSummary(prepared.escrow.contractId).catch(
          () => null,
        );
        if (fresh?.done[action.step]) {
          onEscrowUpdated(fresh);
          setPrepared(null);
          setPhase("done");
          setProgress(`${action.title}: confirmed on-chain.`);
          return;
        }
      }

      setPhase("done");
      setPrepared(null);
      setProgress(
        "Submitted, but not confirmed yet. Refresh the status in a minute before taking another action.",
      );
    } catch (error) {
      setPhase("review");
      setProgress("");
      setProblems([error instanceof Error ? error.message : "Signing failed."]);
    }
  }

  const allChecksPass = prepared?.checks.every((c) => c.ok) ?? false;

  return (
    <div className="space-y-4 rounded-lg border border-slate-700 p-4">
      <div>
        <p className="text-xs uppercase tracking-wide text-slate-400">Next step</p>
        <h3 className="text-lg font-semibold">{config.title}</h3>
        <p className="mt-1 text-sm text-slate-400">{config.describe(escrow)}</p>
      </div>

      {wallets.length === 0 ? (
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          Load your Fystack wallets in the Wallet tab to continue.
        </p>
      ) : eligible.length === 0 ? (
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          None of your Fystack wallets is this escrow&apos;s{" "}
          {config.roleLabel.toLowerCase()} ({allowed.map(shortAddress).join(", ")}).
        </p>
      ) : (
        <div>
          <label htmlFor="escrow-signer" className="mb-2 block text-sm font-medium">
            Sign as ({config.roleLabel})
          </label>
          <select
            id="escrow-signer"
            value={signer?.id ?? ""}
            onChange={(e) => {
              setChosenSignerId(e.target.value);
              reset();
            }}
            disabled={busy || phase === "review"}
            className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm"
          >
            {eligible.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} — {shortAddress(w.address)}
              </option>
            ))}
          </select>
        </div>
      )}

      {kind === "milestone" && (
        <div>
          <label htmlFor="milestone-evidence" className="mb-2 block text-sm font-medium">
            Evidence of completed work
          </label>
          <input
            id="milestone-evidence"
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            maxLength={200}
            disabled={busy || phase === "review"}
            className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm"
          />
        </div>
      )}

      {problems.length > 0 && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
          {problems.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      )}

      {prepared && phase !== "done" && (
        <div className="space-y-3 rounded-lg border border-slate-700 bg-slate-950 p-4">
          <h4 className={`font-semibold ${allChecksPass ? "text-green-400" : "text-red-400"}`}>
            {allChecksPass
              ? "Transaction review: all checks passed"
              : "Transaction review: checks FAILED. Do not sign."}
          </h4>
          <ul className="space-y-1 text-sm">
            {prepared.checks.map((check) => (
              <li key={check.label} className="flex gap-2">
                <span aria-hidden="true" className={check.ok ? "text-green-400" : "text-red-400"}>
                  {check.ok ? "✓" : "✗"}
                </span>
                <span>
                  {check.label}
                  <span className="sr-only">{check.ok ? " passed" : " failed"}</span>
                  {check.detail && (
                    <span className="ml-1 break-all font-mono text-xs text-slate-400">
                      ({check.detail})
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-400">
            Network: Stellar Testnet (applied by Fystack when signing). Not
            signed or submitted yet.
            {prepared.txHash && (
              <span className="block break-all">Prepared hash: {prepared.txHash}</span>
            )}
          </p>
          {prepared.kind === "release" && (
            <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
              Final payout: {prepared.escrow.balance} {prepared.escrow.assetName} to{" "}
              <span className="break-all font-mono text-xs">{prepared.escrow.roles.receiver}</span>,
              minus the Trustless Work fee. This cannot be undone.
            </p>
          )}
        </div>
      )}

      {progress && (
        <p role="status" className="text-sm text-slate-300">
          {progress}
          {resultHash && (
            <a
              href={explorerTxUrl(resultHash)}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-2 font-mono text-xs text-blue-400 underline"
            >
              {resultHash.slice(0, 8)}…
              <span className="sr-only"> (opens Stellar Expert)</span>
            </a>
          )}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        {phase === "review" && prepared ? (
          <>
            <button
              type="button"
              onClick={sign}
              disabled={!allChecksPass}
              className={`flex-1 rounded-lg px-4 py-3 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                config.movesFunds ? "bg-amber-600 hover:bg-amber-500" : "bg-green-700 hover:bg-green-600"
              }`}
            >
              Authorize & sign: {config.verb}
            </button>
            <button
              type="button"
              onClick={reset}
              className="rounded-lg border border-slate-700 px-4 py-3 font-semibold hover:bg-slate-800"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={prepare}
            disabled={busy || !signer}
            className="flex-1 rounded-lg bg-blue-600 px-4 py-3 font-semibold transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Working..." : `Prepare: ${config.title}`}
          </button>
        )}
      </div>
    </div>
  );
}
