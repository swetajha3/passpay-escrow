
// Turns the Trustless Work diagnose response into a simple, typed summary
// for the UI. Browser-safe: no secrets, no server-only imports.

export const ESCROW_STEPS = [
  { id: "deploy", label: "Deploy" },
  { id: "fund", label: "Fund Escrow" },
  { id: "milestone", label: "Mark Complete" },
  { id: "approve", label: "Approve Milestone" },
  { id: "release", label: "Release Funds" },
] as const;

export type EscrowStepId = (typeof ESCROW_STEPS)[number]["id"];

export type EscrowEvent = {
  kind: string;
  label: string;
  txHash: string;
  ledgerSeq: string;
  closedAt: string;
};

export type EscrowMilestone = {
  description: string;
  status: string;
  evidence: string;
  approvalCount: number;
  approvalTarget: number;
};

export type EscrowSummary = {
  contractId: string;
  network: string;
  type: string;
  status: string;
  title: string;
  amount: string;
  balance: string;
  assetName: string;
  roles: {
    receiver: string;
    approvers: string[];
    releaseSigners: string[];
    serviceProviders: string[];
    disputeResolvers: string[];
    platform: string;
    admin: string;
  };
  milestones: EscrowMilestone[];
  isDisputed: boolean;
  disputeResolved: boolean;
  released: boolean;
  allApproved: boolean;
  /** Which lifecycle steps are complete. */
  done: Record<EscrowStepId, boolean>;
  events: EscrowEvent[];
};

const EVENT_LABELS: Record<string, string> = {
  tw_init: "Escrow deployed",
  tw_fund: "Escrow funded",
  tw_ms_change: "Milestone status changed",
  tw_ms_approve: "Milestone approved",
  tw_release: "Funds released",
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const str = (value: any) => (typeof value === "string" ? value : "");
const strArray = (value: any) =>
  Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
const num = (value: any) =>
  typeof value === "number" ? value : Number(value) || 0;

/**
 * Normalise the JSON returned by GET /api/trustless-work/diagnose.
 * Throws if the response does not look like an escrow.
 */
export function summarizeEscrow(json: any): EscrowSummary {
  const escrow = json?.escrow?.escrow;
  const snapshot = escrow?.snapshot;

  if (!escrow || !snapshot || typeof escrow.contractId !== "string") {
    throw new Error("Trustless Work returned an unexpected escrow format.");
  }

  const rawEvents: any[] = Array.isArray(json.escrow.events)
    ? json.escrow.events
    : [];
  const kinds = new Set(rawEvents.map((event) => event?.kind));

  const milestones: EscrowMilestone[] = (
    Array.isArray(snapshot.milestones) ? snapshot.milestones : []
  ).map((m: any) => ({
    description: str(m?.description),
    status: str(m?.status) || "pending",
    evidence: str(m?.evidence),
    approvalCount: num(m?.approvals?.approvalCount),
    approvalTarget: num(m?.approvals?.target),
  }));

  const released = snapshot.released === true;
  const allApproved =
    milestones.length > 0 &&
    milestones.every(
      (m) => m.approvalTarget > 0 && m.approvalCount >= m.approvalTarget,
    );
  const milestoneMarked =
    milestones.length > 0 &&
    milestones.every((m) => m.status.toLowerCase() !== "pending");

  // Balance drops to 0 after release, so also use the event history.
  const funded =
    released || kinds.has("tw_fund") || Number(escrow.balance) > 0;

  return {
    contractId: escrow.contractId,
    network: str(escrow.network),
    type: str(escrow.type),
    status: str(escrow.status),
    title: str(snapshot.title),
    amount: str(escrow.amount) || str(snapshot.amount),
    balance: str(escrow.balance) || "0",
    assetName: str(escrow.asset?.name) || "USDC",
    roles: {
      receiver: str(snapshot.roles?.receiver),
      approvers: strArray(snapshot.roles?.approvers),
      releaseSigners: strArray(snapshot.roles?.releaseSigners),
      serviceProviders: strArray(snapshot.roles?.serviceProviders),
      disputeResolvers: strArray(snapshot.roles?.disputeResolvers),
      platform: str(snapshot.roles?.platform),
      admin: str(snapshot.roles?.admin),
    },
    milestones,
    isDisputed: snapshot.dispute?.isDisputed === true,
    disputeResolved: snapshot.dispute?.resolved === true,
    released,
    allApproved,
    done: {
      deploy: true,
      fund: funded,
      milestone: released || milestoneMarked || kinds.has("tw_ms_change"),
      approve: released || allApproved,
      release: released,
    },
    events: rawEvents.map((event) => ({
      kind: str(event?.kind),
      label: EVENT_LABELS[str(event?.kind)] ?? str(event?.kind),
      txHash: str(event?.txHash),
      ledgerSeq: str(event?.ledgerSeq),
      closedAt: str(event?.ledgerClosedAt),
    })),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Fetches fresh escrow state from our read-only diagnose route. */
export async function fetchEscrowSummary(
  contractId: string,
): Promise<EscrowSummary> {
  const response = await fetch(
    `/api/trustless-work/diagnose?contractId=${encodeURIComponent(contractId)}`,
    { cache: "no-store" },
  );
  const json = await response.json().catch(() => ({}));

  if (!response.ok || json.success !== true) {
    throw new Error(json.error || "Could not load the escrow.");
  }

  return summarizeEscrow(json);
}

export function explorerTxUrl(hash: string) {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}

export function explorerContractUrl(contractId: string) {
  return `https://stellar.expert/explorer/testnet/contract/${contractId}`;
}
