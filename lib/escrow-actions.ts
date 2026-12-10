
// Escrow lifecycle actions: who must sign, what to check before preparing,
// and what the prepared (unsigned) transaction must contain before signing.
// Browser-safe: no secrets, no server-only imports.
//
// Expected contract calls were confirmed from real testnet transactions:
//   fund_escrow(signer, expected_escrow, amount_stroops)
//   change_milestone_status(updates[], service_provider)
//   approve_milestones(milestone_indexes[], approver)
//   release_funds(release_signer, trustless_work_fee_address)

import type { EscrowStepId, EscrowSummary } from "./escrow-status";

export type EscrowActionKind = "fund" | "milestone" | "approve" | "release";

export type ActionConfig = {
  kind: EscrowActionKind;
  step: EscrowStepId;
  title: string;
  verb: string;
  functionName: string;
  /** Which role may sign; "any" means any of the user's wallets. */
  role: "any" | "serviceProviders" | "approvers" | "releaseSigners";
  roleLabel: string;
  movesFunds: boolean;
  /** Plain-language summary shown in the review and confirmation. */
  describe: (escrow: EscrowSummary) => string;
};

export const ACTIONS: Record<EscrowActionKind, ActionConfig> = {
  fund: {
    kind: "fund",
    step: "fund",
    title: "Fund escrow",
    verb: "Fund",
    functionName: "fund_escrow",
    role: "any",
    roleLabel: "Funder",
    movesFunds: true,
    describe: (e) =>
      `Transfer ${e.amount} ${e.assetName} from your wallet into the escrow contract.`,
  },
  milestone: {
    kind: "milestone",
    step: "milestone",
    title: "Mark milestone complete",
    verb: "Mark complete",
    functionName: "change_milestone_status",
    role: "serviceProviders",
    roleLabel: "Service provider",
    movesFunds: false,
    describe: () =>
      "Mark milestone 0 as For Review with your evidence. No funds move.",
  },
  approve: {
    kind: "approve",
    step: "approve",
    title: "Approve milestone",
    verb: "Approve",
    functionName: "approve_milestones",
    role: "approvers",
    roleLabel: "Approver",
    movesFunds: false,
    describe: () => "Record your approval of milestone 0. No funds move.",
  },
  release: {
    kind: "release",
    step: "release",
    title: "Release funds",
    verb: "Release",
    functionName: "release_funds",
    role: "releaseSigners",
    roleLabel: "Release signer",
    movesFunds: true,
    describe: (e) =>
      `Release ${e.balance} ${e.assetName} from escrow to the receiver ${e.roles.receiver}. Trustless Work deducts its service fee. This cannot be undone.`,
  },
};

/** The next action in the lifecycle, or null when finished. */
export function nextAction(escrow: EscrowSummary): EscrowActionKind | null {
  if (!escrow.done.fund) return "fund";
  if (!escrow.done.milestone) return "milestone";
  if (!escrow.done.approve) return "approve";
  if (!escrow.done.release) return "release";
  return null;
}

/** Addresses allowed to sign this action (empty for "any"). */
export function allowedSigners(
  kind: EscrowActionKind,
  escrow: EscrowSummary,
): string[] {
  const role = ACTIONS[kind].role;
  return role === "any" ? [] : escrow.roles[role];
}

/**
 * Checks against FRESH escrow state before preparing a transaction.
 * Returns problems; an empty list means it is safe to prepare.
 */
export function precheck(
  kind: EscrowActionKind,
  escrow: EscrowSummary,
  signer: string,
): string[] {
  const problems: string[] = [];

  if (escrow.released) problems.push("This escrow has already been released.");
  if (escrow.isDisputed && !escrow.disputeResolved) {
    problems.push("This escrow is in dispute.");
  }

  const allowed = allowedSigners(kind, escrow);
  if (allowed.length > 0 && !allowed.includes(signer)) {
    problems.push(
      `The selected wallet is not the escrow's ${ACTIONS[kind].roleLabel.toLowerCase()}.`,
    );
  }

  const milestone = escrow.milestones[0];

  switch (kind) {
    case "fund":
      if (Number(escrow.balance) >= Number(escrow.amount)) {
        problems.push("The escrow is already fully funded.");
      }
      break;
    case "milestone":
      if (!escrow.done.fund) problems.push("Fund the escrow first.");
      if (!milestone) problems.push("The escrow has no milestones.");
      else if (milestone.status.toLowerCase() !== "pending") {
        problems.push(`Milestone 0 is already "${milestone.status}".`);
      }
      break;
    case "approve":
      if (!escrow.done.milestone) {
        problems.push("The service provider must mark the milestone complete first.");
      }
      if (escrow.allApproved) problems.push("The milestone is already approved.");
      break;
    case "release":
      if (!escrow.allApproved) problems.push("The milestone is not approved yet.");
      if (!(Number(escrow.balance) > 0)) problems.push("The escrow holds no funds.");
      if (!escrow.roles.receiver) problems.push("The escrow has no receiver.");
      break;
  }

  return problems;
}

/** "1" -> 10000000n (7 decimals), exact string arithmetic. */
export function toStroops(amount: string): bigint | null {
  const match = /^(\d+)(?:\.(\d{1,7}))?$/.exec(amount.trim());
  if (!match) return null;
  return (
    BigInt(match[1]) * BigInt(10_000_000) +
    BigInt((match[2] ?? "").padEnd(7, "0"))
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export type InspectionCheck = { label: string; ok: boolean; detail?: string };

/**
 * Verifies the inspected (decoded) unsigned transaction matches exactly
 * what the user is about to approve. Every check must pass to sign.
 */
export function verifyInspection(
  kind: EscrowActionKind,
  inspected: any,
  escrow: EscrowSummary,
  signer: string,
): InspectionCheck[] {
  const op = inspected?.operations?.[0];
  const args: any[] = Array.isArray(op?.args) ? op.args : [];
  const config = ACTIONS[kind];

  const checks: InspectionCheck[] = [
    {
      label: "Single operation",
      ok: inspected?.operationCount === 1,
      detail: `${inspected?.operationCount ?? "?"} operation(s)`,
    },
    {
      label: "Contract call",
      ok: op?.type === "invokeHostFunction" &&
        op?.hostFunctionType === "hostFunctionTypeInvokeContract",
      detail: op?.type,
    },
    {
      label: "Escrow contract",
      ok: op?.contractAddress === escrow.contractId,
      detail: op?.contractAddress,
    },
    {
      label: "Function",
      ok: op?.functionName === config.functionName,
      detail: op?.functionName,
    },
    {
      label: "Signed by selected wallet",
      ok: inspected?.sourceAccount === signer,
      detail: inspected?.sourceAccount,
    },
  ];

  switch (kind) {
    case "fund": {
      const expected = toStroops(escrow.amount);
      checks.push(
        {
          label: "Funder argument",
          ok: args[0] === signer,
          detail: args[0],
        },
        {
          label: `Amount is ${escrow.amount} ${escrow.assetName}`,
          ok: expected !== null && args[2] === expected.toString(),
          detail: `${args[2] ?? "?"} stroops`,
        },
        {
          label: "Escrow receiver unchanged",
          ok: args[1]?.roles?.receiver === escrow.roles.receiver,
          detail: args[1]?.roles?.receiver,
        },
      );
      break;
    }
    case "milestone":
      checks.push(
        {
          label: "Service provider argument",
          ok: args[1] === signer,
          detail: args[1],
        },
        {
          label: "Milestone 0 set to For Review",
          ok:
            Array.isArray(args[0]) &&
            args[0].length === 1 &&
            args[0][0]?.milestone_index === 0 &&
            args[0][0]?.new_status === "For Review",
          detail: args[0]?.[0]?.new_status,
        },
      );
      break;
    case "approve":
      checks.push(
        { label: "Approver argument", ok: args[1] === signer, detail: args[1] },
        {
          label: "Approves milestone 0 only",
          ok: Array.isArray(args[0]) && args[0].length === 1 && args[0][0] === 0,
          detail: JSON.stringify(args[0]),
        },
      );
      break;
    case "release":
      checks.push({
        label: "Release signer argument",
        ok: args[0] === signer,
        detail: args[0],
      });
      break;
  }

  return checks;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
