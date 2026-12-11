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
import { fetchEscrowSummary, type EscrowSummary } from "@/lib/escrow-status";
import type { FystackWallet } from "@/lib/fystack-wallets";
import {
  inspectXdr,
  signAndWaitForSubmission,
  validateWithFystack,
  waitFor,
} from "@/lib/escrow-signing";
import { shortAddress } from "../CopyButton";
import { Alert, Button, Field, inputClass, Pill, ProgressLine, ReviewPanel } from "../ui";
import { useConfirm } from "../ConfirmDialog";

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
  const [outcome, setOutcome] = useState<"success" | "warning" | null>(null);
  const { confirm, confirmDialog } = useConfirm();

  if (!kind) {
    return (
      <Alert tone="success">
        <p className="font-medium">Lifecycle complete</p>
        <p className="opacity-90">Funds were released to the receiver.</p>
      </Alert>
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
    setOutcome(null);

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
      await validateWithFystack(signer.id, unsignedXdr);

      // 4. Decode the transaction and compare it with what we expect.
      setProgress("Inspecting the transaction...");
      const inspected = await inspectXdr(unsignedXdr);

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
    const confirmed = await confirm({
      title: `Authorize: ${action.title}`,
      message: `${action.describe(prepared.escrow)} Fystack will add an MPC signature and submit it.`,
      rows: [
        { label: "Signing wallet", value: prepared.signer.address, mono: true },
        { label: "Escrow", value: prepared.escrow.contractId, mono: true },
        { label: "Network", value: "Stellar Testnet" },
      ],
      confirmLabel: "Authorize & sign",
      tone: action.movesFunds ? "money" : "neutral",
    });
    if (!confirmed) return;

    setPhase("signing");
    setProblems([]);

    try {
      const hash = await signAndWaitForSubmission(
        prepared.signer.id,
        prepared.unsignedXdr,
        setProgress,
      );
      setResultHash(hash);

      // "submitted" is not confirmation: wait for the escrow to change.
      setPhase("confirming");
      setProgress("Submitted. Waiting for on-chain confirmation...");
      const fresh = await waitFor(async () => {
        const summary = await fetchEscrowSummary(prepared.escrow.contractId);
        return summary.done[action.step] ? summary : null;
      });

      if (fresh) {
        onEscrowUpdated(fresh);
        setPrepared(null);
        setPhase("done");
        setProgress(`${action.title}: confirmed on-chain.`);
        setOutcome("success");
        return;
      }

      setPhase("done");
      setPrepared(null);
      setOutcome("warning");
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
  const stepNumber = ["fund", "milestone", "approve", "release"].indexOf(kind) + 2;

  return (
    <div className="space-y-4 rounded-xl border border-purple-400/30 bg-purple-500/[0.07] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand font-mono text-xs font-semibold text-on-accent ring-4 ring-purple-500/20">
          {stepNumber}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="text-[15px] font-semibold tracking-tight text-white">{config.title}</h3>
            <Pill tone="purple">{config.roleLabel}</Pill>
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-400">{config.describe(escrow)}</p>
        </div>
      </div>

      {wallets.length === 0 ? (
        <Alert tone="warning">Load your Fystack wallets in the Wallet tab to continue.</Alert>
      ) : eligible.length === 0 ? (
        <Alert tone="warning">
          None of your Fystack wallets is this escrow&apos;s{" "}
          {config.roleLabel.toLowerCase()} ({allowed.map(shortAddress).join(", ")}).
        </Alert>
      ) : (
        <Field id="escrow-signer" label={`Sign as (${config.roleLabel})`}>
          <select
            id="escrow-signer"
            value={signer?.id ?? ""}
            onChange={(e) => {
              setChosenSignerId(e.target.value);
              reset();
            }}
            disabled={busy || phase === "review"}
            className={inputClass}
          >
            {eligible.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} — {shortAddress(w.address)}
              </option>
            ))}
          </select>
        </Field>
      )}

      {kind === "milestone" && (
        <Field id="milestone-evidence" label="Evidence of completed work">
          <input
            id="milestone-evidence"
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            maxLength={200}
            disabled={busy || phase === "review"}
            className={inputClass}
          />
        </Field>
      )}

      {problems.length > 0 && (
        <Alert tone="error">
          {problems.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </Alert>
      )}

      {prepared && phase !== "done" && (
        <ReviewPanel subject="Transaction" checks={prepared.checks}>
          {prepared.kind === "release" && (
            <Alert tone="warning">
              Final payout: {prepared.escrow.balance} {prepared.escrow.assetName} to{" "}
              <span className="break-all font-mono text-xs">{prepared.escrow.roles.receiver}</span>,
              minus the Trustless Work fee. This cannot be undone.
            </Alert>
          )}
          <p className="text-xs text-slate-500">
            Network: Stellar Testnet (applied by Fystack when signing).
            {prepared.txHash && (
              <span className="block break-all font-mono">Prepared hash {prepared.txHash}</span>
            )}
          </p>
        </ReviewPanel>
      )}

      <ProgressLine
        text={progress}
        busy={busy}
        hash={resultHash || undefined}
        tone={outcome ?? "info"}
      />

      <div className="flex flex-col gap-2 sm:flex-row">
        {phase === "review" && prepared ? (
          <>
            <Button
              variant={config.movesFunds ? "warning" : "primary"}
              icon="fingerprint"
              onClick={sign}
              disabled={!allChecksPass}
              className="flex-1"
            >
              Authorize & sign: {config.verb}
            </Button>
            <Button variant="secondary" onClick={reset}>
              Cancel
            </Button>
          </>
        ) : (
          <Button size="lg" icon="send" onClick={prepare} loading={busy} disabled={!signer} className="flex-1">
            {busy ? (phase === "preparing" ? "Preparing transaction…" : "Signing & submitting…") : `Prepare: ${config.title}`}
          </Button>
        )}
      </div>
      {confirmDialog}
    </div>
  );
}
