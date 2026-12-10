"use client";

import {
  ESCROW_STEPS,
  explorerContractUrl,
  explorerTxUrl,
  type EscrowSummary,
} from "@/lib/escrow-status";
import { CopyButton, shortAddress } from "../CopyButton";
import { Icon, UpdatedAt } from "../ui";

function Badge({
  tone,
  children,
}: {
  tone: "green" | "amber" | "red" | "blue" | "slate";
  children: React.ReactNode;
}) {
  const tones = {
    green: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    amber: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    red: "border-red-500/40 bg-red-500/10 text-red-300",
    blue: "border-blue-500/40 bg-blue-500/10 text-blue-300",
    slate: "border-slate-600 bg-slate-800 text-slate-300",
  };
  return (
    <span
      className={`rounded-full border px-3 py-1 text-xs font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

function Stepper({ escrow }: { escrow: EscrowSummary }) {
  const currentIndex = ESCROW_STEPS.findIndex((step) => !escrow.done[step.id]);
  const completed =
    currentIndex === -1 ? ESCROW_STEPS.length : currentIndex;

  return (
    <div>
      <div
        className="h-2 overflow-hidden rounded-full bg-slate-800"
        role="progressbar"
        aria-label="Escrow progress"
        aria-valuemin={0}
        aria-valuemax={ESCROW_STEPS.length}
        aria-valuenow={completed}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all"
          style={{ width: `${(completed / ESCROW_STEPS.length) * 100}%` }}
        />
      </div>

      <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-5">
        {ESCROW_STEPS.map((step, index) => {
          const isDone = escrow.done[step.id];
          const isCurrent = index === currentIndex;
          return (
            <li
              key={step.id}
              aria-current={isCurrent ? "step" : undefined}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm sm:flex-col sm:text-center ${
                isDone
                  ? "border-emerald-600/50 bg-emerald-600/10 text-emerald-200"
                  : isCurrent
                    ? "border-blue-500 bg-blue-500/10 text-blue-200"
                    : "border-slate-700 text-slate-400"
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  isDone
                    ? "bg-emerald-500 text-on-bright"
                    : isCurrent
                      ? "bg-blue-500 text-on-accent"
                      : "bg-slate-700 text-slate-300"
                }`}
              >
                {isDone ? <Icon name="check" className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <span>
                {step.label}
                <span className="sr-only">
                  {isDone ? " (done)" : isCurrent ? " (next)" : " (pending)"}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function RoleRow({ label, addresses }: { label: string; addresses: string[] }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2">
      <dt className="text-sm text-slate-400">{label}</dt>
      <dd className="flex flex-wrap gap-2">
        {addresses.length === 0 ? (
          <span className="text-sm text-slate-500">None</span>
        ) : (
          addresses.map((address) => (
            <span key={address} className="flex items-center gap-2">
              <span className="font-mono text-xs" title={address}>
                {shortAddress(address)}
              </span>
              <CopyButton value={address} label={`${label} address`} />
            </span>
          ))
        )}
      </dd>
    </div>
  );
}

export function EscrowStatusPanel({
  escrow,
  checkedAt,
}: {
  escrow: EscrowSummary;
  /** When this status was read from the network (ms since epoch). */
  checkedAt: number | null;
}) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {escrow.released && <Badge tone="green">Released</Badge>}
        {!escrow.released && escrow.allApproved && (
          <Badge tone="blue">Approved</Badge>
        )}
        {escrow.isDisputed && !escrow.disputeResolved && (
          <Badge tone="red">In dispute</Badge>
        )}
        {escrow.disputeResolved && <Badge tone="amber">Dispute resolved</Badge>}
        {!escrow.released && !escrow.isDisputed && !escrow.allApproved && (
          <Badge tone="slate">In progress</Badge>
        )}
        <Badge tone="slate">
          {escrow.network || "testnet"} · {escrow.type || "single-release"}
        </Badge>
        <span className="ml-auto">
          <UpdatedAt at={checkedAt} label="Status as of" />
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2">
        <span className="min-w-0">
          <span className="block text-xs text-slate-400">Contract</span>
          <span className="block truncate font-mono text-xs" title={escrow.contractId}>
            {escrow.contractId}
          </span>
        </span>
        <CopyButton value={escrow.contractId} label="escrow contract ID" />
      </div>

      <Stepper escrow={escrow} />

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
          <p className="text-xs text-slate-400">Escrow amount</p>
          <p className="tabular text-lg font-medium">
            {escrow.amount} {escrow.assetName}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
          <p className="text-xs text-slate-400">Held in escrow now</p>
          <p className="tabular text-lg font-medium">
            {escrow.balance} {escrow.assetName}
          </p>
        </div>
      </div>

      {escrow.milestones.map((milestone, index) => (
        <div key={index} className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 text-sm">
          <p className="font-medium">
            Milestone {index}: {milestone.description || "Untitled"}
          </p>
          <p className="mt-1 text-slate-400">
            Status: {milestone.status} · Approvals: {milestone.approvalCount}/
            {milestone.approvalTarget}
          </p>
          {milestone.evidence && (
            <p className="mt-1 text-slate-400">Evidence: {milestone.evidence}</p>
          )}
        </div>
      ))}

      <details className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
        <summary className="cursor-pointer rounded text-sm font-medium transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400">Roles</summary>
        <dl className="mt-2 divide-y divide-slate-800">
          <RoleRow label="Receiver" addresses={[escrow.roles.receiver].filter(Boolean)} />
          <RoleRow label="Service provider" addresses={escrow.roles.serviceProviders} />
          <RoleRow label="Approver" addresses={escrow.roles.approvers} />
          <RoleRow label="Release signer" addresses={escrow.roles.releaseSigners} />
          <RoleRow label="Dispute resolver" addresses={escrow.roles.disputeResolvers} />
          <RoleRow label="Platform" addresses={[escrow.roles.platform].filter(Boolean)} />
          <RoleRow label="Admin" addresses={[escrow.roles.admin].filter(Boolean)} />
        </dl>
      </details>

      <div>
        <h3 className="mb-2 text-sm font-semibold">Transaction history</h3>
        {escrow.events.length === 0 ? (
          <p className="text-sm text-slate-500">No on-chain events yet.</p>
        ) : (
          <ol className="space-y-2">
            {escrow.events.map((event) => (
              <li
                key={`${event.kind}-${event.txHash}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2 text-sm"
              >
                <span>
                  {event.label}
                  {event.closedAt && (
                    <span className="ml-2 text-xs text-slate-400">
                      {new Date(event.closedAt).toLocaleString()}
                    </span>
                  )}
                </span>
                {event.txHash && (
                  <span className="flex items-center gap-2">
                    <a
                      href={explorerTxUrl(event.txHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs text-blue-400 underline underline-offset-2 transition hover:text-blue-300"
                    >
                      {event.txHash.slice(0, 8)}…
                      <span className="sr-only"> (opens Stellar Expert)</span>
                    </a>
                    <CopyButton value={event.txHash} label={`${event.label} transaction hash`} />
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      <a
        href={explorerContractUrl(escrow.contractId)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-sm text-blue-400 underline underline-offset-2 transition hover:text-blue-300"
      >
        View contract on Stellar Expert
        <Icon name="external" className="h-3 w-3" />
      </a>
    </div>
  );
}
