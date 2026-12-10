"use client";

import { useState } from "react";
import {
  buildDeployPayload,
  DEMO_ADMIN,
  DEMO_DISPUTE_RESOLVER,
  EMPTY_FORM,
  validateDeployForm,
  verifyDeployInspection,
  type DeployForm,
} from "@/lib/escrow-deploy";
import type { InspectionCheck } from "@/lib/escrow-actions";
import {
  inspectXdr,
  signAndWaitForSubmission,
  validateWithFystack,
  waitFor,
} from "@/lib/escrow-signing";
import {
  explorerTxUrl,
  fetchEscrowSummary,
  type EscrowSummary,
} from "@/lib/escrow-status";
import type { FystackWallet } from "@/lib/fystack-wallets";
import { shortAddress } from "../CopyButton";

type Phase = "edit" | "preparing" | "review" | "signing" | "confirming";

type Prepared = {
  form: DeployForm;
  signer: FystackWallet;
  unsignedXdr: string;
  contractId: string;
  checks: InspectionCheck[];
};

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm text-white outline-none focus:border-blue-500 disabled:opacity-60";

function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}

export function CreateEscrowForm({
  wallets,
  activeWalletId,
  onDeployed,
}: {
  wallets: FystackWallet[];
  activeWalletId: string;
  onDeployed: (escrow: EscrowSummary) => void;
}) {
  const [form, setForm] = useState<DeployForm>(EMPTY_FORM);
  const [senderId, setSenderId] = useState("");
  const [phase, setPhase] = useState<Phase>("edit");
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [progress, setProgress] = useState("");
  const [resultHash, setResultHash] = useState("");

  const sender =
    wallets.find((w) => w.id === (senderId || activeWalletId)) ??
    wallets[0] ??
    null;
  const locked = phase !== "edit";
  const busy = phase === "preparing" || phase === "signing" || phase === "confirming";

  function update<K extends keyof DeployForm>(key: K, value: DeployForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function applyDemoRoles() {
    if (!sender) return;
    const other = wallets.find((w) => w.address !== sender.address);
    if (!other) {
      setProblems([
        "Demo roles need a second Fystack wallet to act as the service provider and receiver.",
      ]);
      return;
    }
    setProblems([]);
    setForm((current) => ({
      ...current,
      serviceProvider: other.address,
      receiver: other.address,
      disputeResolver: DEMO_DISPUTE_RESOLVER,
      admin: DEMO_ADMIN,
    }));
  }

  function backToEdit() {
    setPhase("edit");
    setPrepared(null);
    setProgress("");
  }

  async function prepare() {
    if (!sender) return;

    const formProblems = validateDeployForm(form, sender.address);
    setProblems(formProblems);
    if (formProblems.length) return;

    setPhase("preparing");
    setResultHash("");

    try {
      setProgress("Preparing the escrow deployment...");
      const response = await fetch("/api/trustless-work/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildDeployPayload(form, sender.address)),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || json.success === false || !json.unsignedXdr) {
        throw new Error(json.error || "Could not prepare the deployment.");
      }
      if (typeof json.contractId !== "string" || !json.contractId.startsWith("C")) {
        throw new Error("Trustless Work did not return the new escrow contract ID.");
      }

      setProgress("Validating with Fystack...");
      await validateWithFystack(sender.id, json.unsignedXdr);

      setProgress("Inspecting the transaction...");
      const inspected = await inspectXdr(json.unsignedXdr);

      setPrepared({
        form,
        signer: sender,
        unsignedXdr: json.unsignedXdr,
        contractId: json.contractId,
        checks: verifyDeployInspection(inspected, form, sender.address),
      });
      setPhase("review");
      setProgress("");
    } catch (error) {
      setPrepared(null);
      setPhase("edit");
      setProgress("");
      setProblems([error instanceof Error ? error.message : "Preparation failed."]);
    }
  }

  async function sign() {
    if (!prepared || prepared.checks.some((c) => !c.ok)) return;

    const confirmed = window.confirm(
      `Authorize an MPC signature and deploy this escrow?\n\n` +
        `Amount: ${prepared.form.amount} USDC (funded in the next step)\n` +
        `Receiver: ${prepared.form.receiver}\n` +
        `Service provider: ${prepared.form.serviceProvider}\n` +
        `Signing wallet: ${prepared.signer.address}\n` +
        `Network: Stellar Testnet`,
    );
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

      // Submitted is not confirmation: wait until the escrow can be read.
      setPhase("confirming");
      setProgress("Submitted. Waiting for the new escrow to appear on-chain...");
      const escrow = await waitFor(() => fetchEscrowSummary(prepared.contractId));

      if (!escrow) {
        setPhase("review");
        setProgress(
          `Submitted, but the escrow is not readable yet. Check contract ${prepared.contractId} again in a minute.`,
        );
        return;
      }

      setPrepared(null);
      setPhase("edit");
      setForm(EMPTY_FORM);
      setProgress(`Escrow deployed: ${escrow.contractId}. Next step: fund it.`);
      onDeployed(escrow);
    } catch (error) {
      setPhase("review");
      setProgress("");
      setProblems([error instanceof Error ? error.message : "Signing failed."]);
    }
  }

  const allChecksPass = prepared?.checks.every((c) => c.ok) ?? false;

  if (wallets.length === 0) {
    return (
      <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
        Load your Fystack wallets in the Wallet tab to create an escrow.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <Field id="escrow-sender" label="Your wallet (approver & release signer)">
        <select
          id="escrow-sender"
          value={sender?.id ?? ""}
          onChange={(e) => setSenderId(e.target.value)}
          disabled={locked}
          className={inputClass}
        >
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name} — {shortAddress(w.address)}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id="escrow-title" label="Title">
          <input id="escrow-title" value={form.title} maxLength={100} disabled={locked}
            onChange={(e) => update("title", e.target.value)} className={inputClass} />
        </Field>
        <Field id="escrow-amount" label="Amount (USDC)">
          <input id="escrow-amount" value={form.amount} inputMode="decimal" disabled={locked}
            onChange={(e) => update("amount", e.target.value)} className={inputClass} />
        </Field>
      </div>

      <Field id="escrow-description" label="Description">
        <textarea id="escrow-description" value={form.description} rows={2} maxLength={300}
          disabled={locked} onChange={(e) => update("description", e.target.value)}
          className={inputClass} />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_8rem]">
        <Field id="escrow-milestone" label="Milestone">
          <input id="escrow-milestone" value={form.milestone} maxLength={150} disabled={locked}
            onChange={(e) => update("milestone", e.target.value)} className={inputClass} />
        </Field>
        <Field id="escrow-fee" label="Platform fee %">
          <input id="escrow-fee" value={form.platformFee} inputMode="numeric" disabled={locked}
            onChange={(e) => update("platformFee", e.target.value)} className={inputClass} />
        </Field>
      </div>

      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Roles</h3>
        <button
          type="button"
          onClick={applyDemoRoles}
          disabled={locked}
          className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800 disabled:opacity-50"
        >
          Use Demo Roles
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {(
          [
            ["serviceProvider", "Service provider (does the work)"],
            ["receiver", "Receiver (gets paid)"],
            ["disputeResolver", "Dispute resolver"],
            ["admin", "Admin"],
          ] as const
        ).map(([key, label]) => (
          <Field key={key} id={`escrow-${key}`} label={label}>
            <input
              id={`escrow-${key}`}
              value={form[key]}
              placeholder="G..."
              spellCheck={false}
              disabled={locked}
              onChange={(e) => update(key, e.target.value)}
              className={`${inputClass} font-mono text-xs`}
            />
          </Field>
        ))}
      </div>

      <p className="text-xs text-slate-400">
        Stellar Testnet · Single release · USDC · Your wallet is the approver,
        release signer and platform.
      </p>

      {problems.length > 0 && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
          {problems.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      )}

      {prepared && (
        <div className="space-y-3 rounded-lg border border-slate-700 bg-slate-950 p-4">
          <h4 className={`font-semibold ${allChecksPass ? "text-green-400" : "text-red-400"}`}>
            {allChecksPass
              ? "Deployment review: all checks passed"
              : "Deployment review: checks FAILED. Do not sign."}
          </h4>
          <p className="break-all text-xs text-slate-400">
            New escrow contract: <span className="font-mono">{prepared.contractId}</span>
          </p>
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
            Deploying moves no USDC; funding is the next step. Not signed or
            submitted yet.
          </p>
        </div>
      )}

      {progress && (
        <p role="status" className="break-all text-sm text-slate-300">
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
              className="flex-1 rounded-lg bg-green-700 px-4 py-3 font-semibold transition hover:bg-green-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Authorize & sign: Deploy escrow
            </button>
            <button
              type="button"
              onClick={backToEdit}
              className="rounded-lg border border-slate-700 px-4 py-3 font-semibold hover:bg-slate-800"
            >
              Edit
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={prepare}
            disabled={busy || !sender}
            className="flex-1 rounded-lg bg-indigo-600 px-4 py-3 font-semibold transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Working..." : "Prepare escrow deployment"}
          </button>
        )}
      </div>
    </div>
  );
}
