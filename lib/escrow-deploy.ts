
// Building and verifying a new single-release escrow deployment.
// Browser-safe: no secrets, no server-only imports.
//
// Confirmed from a real testnet deployment: Trustless Work calls
//   <deployer>.tw_new_single_release_escrow(
//     deployer, wasm_hash, salt, "initialize_escrow", [escrow], [...])
// where `escrow` contains the full amount, roles, milestones and asset.

import { StrKey } from "@stellar/stellar-sdk";
import { toStroops, type InspectionCheck } from "./escrow-actions";

/** Trustless Work's testnet escrow deployer contract. */
export const TW_DEPLOYER_CONTRACT =
  "CD4UZWN7MRMW7B6C74F6ES4YMKTZGGN6UBRSDCA5QKNQSRZYS6EPTZEQ";

/** Circle testnet USDC (Stellar Asset Contract). */
export const USDC_CONTRACT =
  "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";

/**
 * Dispute resolver and admin used by the first demo escrow. They are
 * only involved in disputes, which this MVP does not exercise.
 */
export const DEMO_DISPUTE_RESOLVER =
  "GCFQOOG6ZTIL46WO23JPALD4GPLIHJQDRJ2RJ4JNDHSIYH6HGYJU7MMY";
export const DEMO_ADMIN =
  "GA3SA5JXFU5BGLZQFAST3AYOZ2VIIPJWDMWI7KG6Z4G2F5DGSNN3DUMY";

export type DeployForm = {
  title: string;
  description: string;
  milestone: string;
  amount: string;
  platformFee: string;
  serviceProvider: string;
  receiver: string;
  disputeResolver: string;
  admin: string;
};

export const EMPTY_FORM: DeployForm = {
  title: "PassPay Protected Payment",
  description: "Protected single-release payment using Stellar.",
  milestone: "Complete the agreed work",
  amount: "1",
  platformFee: "0",
  serviceProvider: "",
  receiver: "",
  disputeResolver: "",
  admin: "",
};

const isAccount = (value: string) => StrKey.isValidEd25519PublicKey(value);

/** Returns problems with the form; empty means it can be prepared. */
export function validateDeployForm(form: DeployForm, signer: string): string[] {
  const problems: string[] = [];

  if (!form.title.trim()) problems.push("Enter a title.");
  if (!form.description.trim()) problems.push("Enter a description.");
  if (!form.milestone.trim()) problems.push("Describe the milestone.");

  const stroops = toStroops(form.amount);
  if (stroops === null || stroops <= BigInt(0)) {
    problems.push("Enter a positive USDC amount (up to 7 decimals).");
  }

  if (!/^\d+$/.test(form.platformFee.trim()) || Number(form.platformFee) > 100) {
    problems.push("Platform fee must be a whole percentage between 0 and 100.");
  }

  const roles: [string, string][] = [
    ["Service provider", form.serviceProvider],
    ["Receiver", form.receiver],
    ["Dispute resolver", form.disputeResolver],
    ["Admin", form.admin],
  ];
  for (const [label, value] of roles) {
    if (!isAccount(value.trim())) {
      problems.push(`${label} must be a valid Stellar account (G...).`);
    }
  }

  // The sender approves and releases; the other parties must differ.
  const parties = [
    signer,
    form.receiver.trim(),
    form.disputeResolver.trim(),
    form.admin.trim(),
  ];
  if (new Set(parties).size !== parties.length) {
    problems.push(
      "Your wallet, the receiver, the dispute resolver and the admin must all be different accounts.",
    );
  }
  if (form.serviceProvider.trim() === signer) {
    problems.push("The service provider must be different from your wallet.");
  }

  return problems;
}

/** Request body for POST /api/trustless-work/deploy. */
export function buildDeployPayload(form: DeployForm, signer: string) {
  return {
    signer,
    engagementId: crypto.randomUUID(),
    title: form.title.trim(),
    description: form.description.trim(),
    amount: Number(form.amount),
    platformFee: Number(form.platformFee),
    roles: {
      approvers: [signer],
      serviceProviders: [form.serviceProvider.trim()],
      platform: signer,
      releaseSigners: [signer],
      disputeResolvers: [form.disputeResolver.trim()],
      receiver: form.receiver.trim(),
      admin: form.admin.trim(),
    },
    milestones: [
      {
        description: form.milestone.trim(),
        status: "pending",
        approvalsTarget: 1,
      },
    ],
    trustline: { contractId: USDC_CONTRACT, symbol: "USDC" },
  };
}

const sameList = (actual: unknown, expected: string[]) =>
  Array.isArray(actual) &&
  actual.length === expected.length &&
  expected.every((value, i) => actual[i] === value);

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Verifies the decoded deployment matches the form exactly. */
export function verifyDeployInspection(
  inspected: any,
  form: DeployForm,
  signer: string,
): InspectionCheck[] {
  const op = inspected?.operations?.[0];
  const args: any[] = Array.isArray(op?.args) ? op.args : [];
  const escrow = Array.isArray(args[4]) ? args[4][0] : undefined;
  const roles = escrow?.roles ?? {};
  const milestones: any[] = Array.isArray(escrow?.milestones) ? escrow.milestones : [];
  const expectedAmount = toStroops(form.amount)?.toString();

  return [
    {
      label: "Single operation",
      ok: inspected?.operationCount === 1,
      detail: `${inspected?.operationCount ?? "?"} operation(s)`,
    },
    {
      label: "Trustless Work deployer contract",
      ok: op?.contractAddress === TW_DEPLOYER_CONTRACT,
      detail: op?.contractAddress,
    },
    {
      label: "Function",
      ok: op?.functionName === "tw_new_single_release_escrow",
      detail: op?.functionName,
    },
    {
      label: "Signed by selected wallet",
      ok: inspected?.sourceAccount === signer && args[0] === signer,
      detail: inspected?.sourceAccount,
    },
    {
      label: `Amount is ${form.amount} USDC`,
      ok: !!expectedAmount && escrow?.amount === expectedAmount,
      detail: `${escrow?.amount ?? "?"} stroops`,
    },
    {
      label: "Asset is testnet USDC",
      ok: escrow?.trustline?.address === USDC_CONTRACT,
      detail: escrow?.trustline?.address,
    },
    {
      label: `Platform fee is ${form.platformFee}%`,
      ok: String(escrow?.platform_fee) === form.platformFee.trim(),
      detail: String(escrow?.platform_fee),
    },
    {
      label: "Receiver",
      ok: roles.receiver === form.receiver.trim(),
      detail: roles.receiver,
    },
    {
      label: "Service provider",
      ok: sameList(roles.service_providers, [form.serviceProvider.trim()]),
      detail: JSON.stringify(roles.service_providers),
    },
    {
      label: "You are approver, release signer and platform",
      ok:
        sameList(roles.approvers, [signer]) &&
        sameList(roles.release_signers, [signer]) &&
        roles.platform === signer,
    },
    {
      label: "Dispute resolver",
      ok: sameList(roles.dispute_resolvers, [form.disputeResolver.trim()]),
      detail: JSON.stringify(roles.dispute_resolvers),
    },
    {
      label: "Admin",
      ok: roles.admin === form.admin.trim(),
      detail: roles.admin,
    },
    {
      label: "One pending milestone needing 1 approval",
      ok:
        milestones.length === 1 &&
        milestones[0]?.status === "pending" &&
        String(milestones[0]?.approvals?.target) === "1" &&
        milestones[0]?.description === form.milestone.trim(),
      detail: milestones[0]?.description,
    },
    {
      label: "Not released, not disputed",
      ok: escrow?.released === false && escrow?.dispute?.is_disputed === false,
    },
  ];
}
/* eslint-enable @typescript-eslint/no-explicit-any */
