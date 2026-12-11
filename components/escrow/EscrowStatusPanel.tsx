"use client";

import {
  ESCROW_STEPS,
  explorerContractUrl,
  type EscrowSummary,
} from "@/lib/escrow-status";
import { CopyButton, shortAddress } from "../CopyButton";
import { focusRing, Icon, insetClass, Pill, TxLink, UpdatedAt, type PillTone } from "../ui";

/** Short display names for the five lifecycle steps. */
const SHORT_LABELS: Record<(typeof ESCROW_STEPS)[number]["id"], string> = {
  deploy: "Deploy",
  fund: "Fund",
  milestone: "Complete",
  approve: "Approve",
  release: "Release",
};

/** Horizontal five-step lifecycle stepper. */
function Stepper({ escrow }: { escrow: EscrowSummary }) {
  const currentIndex = ESCROW_STEPS.findIndex((step) => !escrow.done[step.id]);
  const completed = currentIndex === -1 ? ESCROW_STEPS.length : currentIndex;

  return (
    <ol
      aria-label={`Escrow progress: ${completed} of ${ESCROW_STEPS.length} steps done`}
      className="grid grid-cols-5"
    >
      {ESCROW_STEPS.map((step, index) => {
        const isDone = escrow.done[step.id];
        const isCurrent = index === currentIndex;
        const lineDone = index < completed;
        return (
          <li
            key={step.id}
            aria-current={isCurrent ? "step" : undefined}
            className="relative flex flex-col items-center gap-2 text-center"
          >
            {/* Connector to the next step. */}
            {index < ESCROW_STEPS.length - 1 && (
              <span
                aria-hidden="true"
                className={`absolute left-[calc(50%+1.25rem)] right-[calc(-50%+1.25rem)] top-[0.9375rem] h-0.5 rounded-full transition-colors duration-300 ${
                  lineDone ? "bg-emerald-400/70" : "bg-line-strong"
                }`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative flex h-8 w-8 items-center justify-center rounded-full font-mono text-xs font-semibold transition-all duration-300 ${
                isDone
                  ? "bg-emerald-500 text-on-bright"
                  : isCurrent
                    ? "bg-brand text-on-accent ring-4 ring-purple-500/25"
                    : "bg-raised text-slate-500 ring-1 ring-inset ring-line-strong"
              }`}
            >
              {isDone ? <Icon name="check" className="h-4 w-4" /> : index + 1}
            </span>
            <span
              className={`text-[11px] font-medium sm:text-xs ${
                isDone ? "text-emerald-300" : isCurrent ? "text-white" : "text-slate-500"
              }`}
            >
              {SHORT_LABELS[step.id]}
              <span className="sr-only">
                {isDone ? " (done)" : isCurrent ? " (next)" : " (pending)"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** The four on-chain status flags as compact colour-coded pills. */
function Flags({ escrow }: { escrow: EscrowSummary }) {
  const flags: { label: string; on: boolean; tone: PillTone }[] = [
    { label: "approved", on: escrow.allApproved, tone: "emerald" },
    { label: "dispute", on: escrow.isDisputed, tone: "rose" },
    { label: "released", on: escrow.released, tone: "emerald" },
    { label: "resolved", on: escrow.disputeResolved, tone: "amber" },
  ];
  return (
    <ul aria-label="Status flags" className="flex min-w-0 flex-1 flex-wrap gap-1.5">
      {flags.map((flag) => (
        <li key={flag.label}>
          <Pill tone={flag.on ? flag.tone : "muted"} dot className="font-mono text-[11px]">
            <span>
              {flag.label}
              <span className={flag.on ? "" : "text-slate-500"}>: {flag.on ? "true" : "false"}</span>
            </span>
          </Pill>
        </li>
      ))}
    </ul>
  );
}

/** Stepper + flags, shown above the next action. */
export function EscrowProgress({
  escrow,
  checkedAt,
}: {
  escrow: EscrowSummary;
  checkedAt: number | null;
}) {
  return (
    <div className={`${insetClass} space-y-5 p-4 sm:p-5`}>
      <Stepper escrow={escrow} />
      <div className="space-y-2.5 border-t border-line pt-4">
        <Flags escrow={escrow} />
        <UpdatedAt at={checkedAt} label="As of" />
      </div>
    </div>
  );
}

function RoleRow({ label, addresses }: { label: string; addresses: string[] }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
      <dt className="text-[13px] text-slate-400">{label}</dt>
      <dd className="flex flex-wrap gap-2">
        {addresses.length === 0 ? (
          <span className="text-[13px] text-slate-500">None</span>
        ) : (
          addresses.map((address) => (
            <span key={address} className="flex items-center gap-2">
              <span className="font-mono text-xs text-slate-200" title={address}>
                {shortAddress(address)}
              </span>
              <CopyButton value={address} label={`${label} address`} iconOnly />
            </span>
          ))
        )}
      </dd>
    </div>
  );
}

/** Amounts, milestone, roles and on-chain history. */
export function EscrowStatusPanel({ escrow }: { escrow: EscrowSummary }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5">
        {(
          [
            ["Escrow amount", escrow.amount],
            ["Held in escrow now", escrow.balance],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className={`${insetClass} p-4`}>
            <p className="text-[12px] text-slate-500">{label}</p>
            <p className="mt-1.5 flex items-baseline gap-1.5">
              <span className="font-mono text-xl font-semibold tracking-tight text-white">{value}</span>
              <span className="text-xs font-medium text-slate-400">{escrow.assetName}</span>
            </p>
          </div>
        ))}
      </div>

      <div className={`${insetClass} flex items-center justify-between gap-3 px-4 py-3`}>
        <span className="min-w-0">
          <span className="block text-[12px] text-slate-500">
            Contract · {escrow.network || "testnet"} · {escrow.type || "single-release"}
          </span>
          <span className="block truncate font-mono text-xs text-slate-200" title={escrow.contractId}>
            {escrow.contractId}
          </span>
        </span>
        <CopyButton value={escrow.contractId} label="escrow contract ID" iconOnly />
      </div>

      {escrow.milestones.map((milestone, index) => (
        <div key={index} className={`${insetClass} p-4 text-[13px]`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="font-medium text-white">
              Milestone {index}: {milestone.description || "Untitled"}
            </p>
            <Pill tone="muted" className="font-mono text-[11px]">
              {milestone.approvalCount}/{milestone.approvalTarget} approvals
            </Pill>
          </div>
          <p className="mt-1 text-slate-400">Status: {milestone.status}</p>
          {milestone.evidence && <p className="mt-1 text-slate-400">Evidence: {milestone.evidence}</p>}
        </div>
      ))}

      <details className={`${insetClass} group px-4 py-3`}>
        <summary
          className={`flex cursor-pointer list-none items-center justify-between rounded text-[13px] font-medium text-slate-200 transition hover:text-white ${focusRing}`}
        >
          Roles
          <Icon name="arrowDown" className="h-3.5 w-3.5 text-slate-500 transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <dl className="mt-2 divide-y divide-line">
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
        <h3 className="mb-2 text-[13px] font-semibold text-slate-200">Transaction history</h3>
        {escrow.events.length === 0 ? (
          <p className="text-[13px] text-slate-500">No on-chain events yet.</p>
        ) : (
          <ol className="divide-y divide-line overflow-hidden rounded-xl ring-1 ring-inset ring-line">
            {escrow.events.map((event) => (
              <li
                key={`${event.kind}-${event.txHash}`}
                className="flex flex-wrap items-center justify-between gap-2 bg-raised px-4 py-2.5 text-[13px]"
              >
                <span className="flex items-center gap-2">
                  <Icon name="check" className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-slate-200">{event.label}</span>
                  {event.closedAt && (
                    <span className="text-xs text-slate-500">
                      {new Date(event.closedAt).toLocaleString()}
                    </span>
                  )}
                </span>
                {event.txHash && (
                  <span className="flex items-center gap-2">
                    <TxLink hash={event.txHash} className="text-purple-300" />
                    <CopyButton value={event.txHash} label={`${event.label} transaction hash`} iconOnly />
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
        className={`inline-flex items-center gap-1 rounded text-[13px] text-purple-300 underline underline-offset-2 transition hover:text-purple-200 ${focusRing}`}
      >
        View contract on Stellar Expert
        <Icon name="external" className="h-3 w-3" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );
}
