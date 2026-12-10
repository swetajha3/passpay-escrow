
"use client";

import { useState } from "react";

type Wallet = {
  id?: string;
  name?: string;
  address?: string;
  chain?: string;
};

type TransactionKind =
  | "deploy"
  | "fund"
  | "milestone-status"
  | "approve"
  | "release";

const USDC_CONTRACT =
  "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";

const EXISTING_CONTRACT_ID =
  "CDJOK77LN6XC2ZD5NAF34T3T6JX3UA7THTKAGHXUC5AA3QFF3TIERRHY";

function unwrap(data: any): any {
  return data?.data?.data ?? data?.data ?? data;
}

export default function EscrowPage() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [walletId, setWalletId] = useState("");
const [serviceProviderWalletId, setServiceProviderWalletId] = useState("");

  const [recipient, setRecipient] = useState("");
  const [resolver, setResolver] = useState("");
  const [admin, setAdmin] = useState("");

  const [title, setTitle] = useState("PassPay Protected Payment");
  const [description, setDescription] = useState(
    "Protected single-release payment using Stellar."
  );
  const [milestone, setMilestone] = useState("Complete the demo task");
  const [amount, setAmount] = useState("1");

  const [unsignedXdr, setUnsignedXdr] = useState("");
  const [transactionHash, setTransactionHash] = useState("");
const [inspection, setInspection] = useState<any>(null);
  const [contractId, setContractId] = useState(EXISTING_CONTRACT_ID);
  const [signingId, setSigningId] = useState("");

  const [transactionKind, setTransactionKind] =
    useState<TransactionKind | null>(null);

  const [message, setMessage] = useState("");
  const [validation, setValidation] = useState("");
  const [status, setStatus] = useState("");

  const [loading, setLoading] = useState(false);

  const selectedWallet = wallets.find(
    (wallet) => wallet.id === walletId
  );

const serviceProviderWallet = wallets.find(
  (wallet) => wallet.id === serviceProviderWalletId
);
  function resetTransaction(kind: TransactionKind) {
    setUnsignedXdr("");
setInspection(null);
    setTransactionHash("");
    setSigningId("");
    setValidation("");
    setStatus("");
    setTransactionKind(kind);
  }

  async function loadWallets() {
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/fystack/wallets", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load Fystack wallets.");
      }

      const items = Array.isArray(data)
        ? data
        : data.data?.wallets ??
          data.wallets ??
          data.data ??
          [];

      if (!Array.isArray(items)) {
        throw new Error("Unexpected Fystack wallet response.");
      }

      setWallets(items);

      const firstWallet = items.find(
        (wallet: Wallet) => wallet.id && wallet.address
      );

      setWalletId(firstWallet?.id ?? "");

      setMessage(`Loaded ${items.length} Fystack wallet(s).`);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Wallet loading failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function validateTransaction(
    wallet: Wallet,
    xdr: string
  ) {
    if (!wallet.id) {
      throw new Error("Selected wallet ID is missing.");
    }

    const response = await fetch("/api/escrow/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        walletId: wallet.id,
        unsignedXdr: xdr,
      }),
    });

    const json = await response.json();
    const result = unwrap(json);

    if (!response.ok || result.valid !== true) {
      throw new Error(
        result.error || "Transaction validation failed."
      );
    }

    setValidation("Transaction validated successfully.");
  }


  async function inspectTransaction(xdr: string) {
    const response = await fetch("/api/trustless-work/inspect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unsignedXdr: xdr }),
    });

    const result = await response.json();

    if (!response.ok || result.success !== true) {
      throw new Error(
        result.error || "Transaction inspection failed.",
      );
    }

    setInspection(result);
    return result;
  }


  async function deployAndValidate() {
    if (!selectedWallet?.id || !selectedWallet.address) {
      setMessage("Load and select a valid Fystack wallet first.");
      return;
    }

    if (!recipient.trim() || !resolver.trim() || !admin.trim()) {
      setMessage("Enter the recipient, dispute resolver, and admin addresses.");
      return;
    }

    const addresses = [
      selectedWallet.address.trim(),
      recipient.trim(),
      resolver.trim(),
      admin.trim(),
    ];

    if (new Set(addresses).size !== addresses.length) {
      setMessage(
        "Sender, recipient, dispute resolver, and admin must be different addresses."
      );
      return;
    }

    if (!title.trim() || !description.trim() || !milestone.trim()) {
      setMessage("Complete the escrow title, description, and milestone.");
      return;
    }

    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      setMessage("Enter a valid positive USDC amount.");
      return;
    }

    setLoading(true);
    setMessage("Preparing escrow with Trustless Work...");
    resetTransaction("deploy");
    setContractId("");

    try {
      const payload = {
        signer: selectedWallet.address,
        engagementId: crypto.randomUUID(),
        title: title.trim(),
        description: description.trim(),
        amount: Number(amount),
        platformFee: 0,
        roles: {
          approvers: [selectedWallet.address],
          serviceProviders: [recipient.trim()],
          platform: selectedWallet.address,
          releaseSigners: [selectedWallet.address],
          disputeResolvers: [resolver.trim()],
          receiver: recipient.trim(),
          admin: admin.trim(),
        },
        milestones: [
          {
            description: milestone.trim(),
            status: "pending",
            approvalsTarget: 1,
          },
        ],
        trustline: {
          contractId: USDC_CONTRACT,
          symbol: "USDC",
        },
      };

      const response = await fetch("/api/trustless-work/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await response.json();
      const result = unwrap(json);

      if (!response.ok || json.success === false) {
        throw new Error(
          result.error || "Trustless Work deployment preparation failed."
        );
      }

      if (!result.unsignedXdr) {
        throw new Error("Trustless Work did not return an unsigned XDR.");
      }

      setUnsignedXdr(result.unsignedXdr);
      setTransactionHash(result.txHash ?? "");
      setContractId(result.contractId ?? "");

      setMessage("Unsigned deployment prepared. Validating...");

      await validateTransaction(selectedWallet, result.unsignedXdr);

      setMessage(
        "Escrow deployment prepared and validated. Review before signing."
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Escrow preparation failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function fundAndValidate() {
    if (!selectedWallet?.id || !selectedWallet.address) {
      setMessage("Load and select a valid Fystack wallet first.");
      return;
    }

    if (!contractId.trim()) {
      setMessage("Enter the deployed escrow contract ID.");
      return;
    }

    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      setMessage("Enter a valid positive USDC funding amount.");
      return;
    }

    setLoading(true);
    setMessage("Preparing escrow funding transaction...");
    resetTransaction("fund");

    try {
      const response = await fetch("/api/trustless-work/fund", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(amount),
          contractId: contractId.trim(),
          signer: selectedWallet.address,
        }),
      });

      const json = await response.json();
      const result = unwrap(json);

      if (!response.ok || json.success === false) {
        throw new Error(
          result.error || "Could not prepare escrow funding."
        );
      }

      if (!result.unsignedXdr) {
        throw new Error(
          "Trustless Work did not return an unsigned funding transaction."
        );
      }

      setUnsignedXdr(result.unsignedXdr);
      setTransactionHash(result.txHash ?? "");

      setMessage("Unsigned funding transaction prepared. Validating...");

      await validateTransaction(selectedWallet, result.unsignedXdr);

      setMessage(
        "Funding transaction prepared and validated. Review the amount and contract before signing."
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Funding preparation failed."
      );
    } finally {
      setLoading(false);
    }
  }

async function prepareMilestoneForReview() {
  if (!contractId.trim()) {
    setMessage("Enter the existing escrow contract ID.");
    return;
  }

  if (!serviceProviderWallet?.address) {
    setMessage("Select the service-provider wallet first.");
    return;
  }

  setLoading(true);
  setMessage("Preparing milestone review transaction...");
  resetTransaction("milestone-status");

  try {
    const response = await fetch(
      "/api/trustless-work/milestone-status",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contractId: contractId.trim(),
          serviceProvider: serviceProviderWallet.address,
          index: 0,
          evidence: "PassPay demo milestone completed",
        }),
      },
    );

    const json = await response.json();

    if (!response.ok || json.success === false) {
      throw new Error(
        json.error || "Could not prepare milestone status transaction.",
      );
    }

    if (!json.unsignedXdr) {
      throw new Error("Trustless Work did not return unsigned XDR.");
    }

    setUnsignedXdr(json.unsignedXdr);
    setTransactionHash(json.txHash ?? "");
    setMessage(
      "Milestone review transaction prepared. Validate it before signing.",
    );

    await validateTransaction(
      serviceProviderWallet,
      json.unsignedXdr,
    );

    setMessage(
      "Milestone review transaction prepared and validated. Review before signing.",
    );
  } catch (error) {
    setMessage(
      error instanceof Error
        ? error.message
        : "Milestone review preparation failed.",
    );
  } finally {
    setLoading(false);
  }
}
  async function prepareApproval() {
    if (!contractId.trim()) {
      setMessage("Enter the escrow contract ID.");
      return;
    }

    if (!selectedWallet?.id || !selectedWallet.address) {
      setMessage("Select the sender/approver wallet first.");
      return;
    }

    setLoading(true);
    setMessage("Preparing milestone approval transaction...");
    resetTransaction("approve");

    try {
      const response = await fetch("/api/trustless-work/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contractId: contractId.trim(),
          approver: selectedWallet.address,
          milestoneIndexes: [0],
        }),
      });

      const json = await response.json();

      if (!response.ok || json.success === false) {
        throw new Error(
          json.error || "Could not prepare milestone approval.",
        );
      }

      if (!json.unsignedXdr) {
        throw new Error("Trustless Work did not return unsigned XDR.");
      }

      setUnsignedXdr(json.unsignedXdr);
      setTransactionHash(json.txHash ?? "");

      await validateTransaction(selectedWallet, json.unsignedXdr);

      setMessage(
        "Milestone approval transaction prepared and validated. Review before signing.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Milestone approval preparation failed.",
      );
    } finally {
      setLoading(false);
    }
  }


  async function prepareRelease() {
    if (!contractId.trim()) {
      setMessage("Enter the escrow contract ID.");
      return;
    }

    if (!selectedWallet?.id || !selectedWallet.address) {
      setMessage("Select the release signer wallet first.");
      return;
    }

    setLoading(true);
    setMessage("Preparing escrow release transaction...");
    resetTransaction("release");

    try {
      const response = await fetch("/api/trustless-work/release", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contractId: contractId.trim(),
          releaseSigner: selectedWallet.address,
        }),
      });

      const json = await response.json();

      if (!response.ok || json.success === false) {
        throw new Error(
          json.error || "Could not prepare release transaction.",
        );
      }

      if (!json.unsignedXdr) {
        throw new Error("Trustless Work did not return unsigned XDR.");
      }

    
      setUnsignedXdr(json.unsignedXdr);
      setTransactionHash(json.txHash ?? "");

      await validateTransaction(selectedWallet, json.unsignedXdr);

      const inspected = await inspectTransaction(json.unsignedXdr);

     if (
  inspected.network !== "Stellar Testnet" ||
  inspected.operationCount !== 1 ||
  inspected.operations?.[0]?.type !== "invokeHostFunction" ||
  inspected.operations?.[0]?.functionName !== "release_funds" ||
  inspected.operations?.[0]?.contractAddress !== contractId.trim()
) {
        setValidation("");
        setInspection(null);
       throw new Error(
  `Release inspection mismatch: network=${inspected.network}, operationCount=${inspected.operationCount}, operationType=${inspected.operations?.[0]?.type}, function=${inspected.operations?.[0]?.functionName}, contractAddress=${inspected.operations?.[0]?.contractAddress}, expectedContract=${contractId.trim()}`,
);
      }

      setMessage(
        "Release transaction prepared and validated. Inspect before signing.",
      );
    } catch (error) {
      // Never leave a release transaction signable unless it was
      // both validated and inspected successfully.
      setValidation("");
      setInspection(null);
      setMessage(
        error instanceof Error
          ? error.message
          : "Release transaction preparation failed.",
      );
    } finally {
      setLoading(false);
    }
  }



  async function signEscrow() {
    const signingWallet =
      transactionKind === "milestone-status"
        ? serviceProviderWallet
        : selectedWallet;

    if (
      !signingWallet?.id ||
      !signingWallet.address ||
      !unsignedXdr ||
      !validation ||
      !transactionKind
    ) {
      setMessage(
        "Select the correct wallet and prepare and validate a transaction before signing.",
      );
      return;
    }

    
const action =
  transactionKind === "fund"
    ? "FUND this escrow. This transaction will transfer USDC from your selected wallet to the escrow contract."
    : transactionKind === "milestone-status"
      ? "MARK milestone 0 as For Review. This updates the escrow milestone using the service-provider wallet."
      : transactionKind === "approve"
        ? "APPROVE milestone 0. This records your approval as the escrow approver."
        : transactionKind === "release"
          ? "RELEASE the escrow funds to the configured receiver. This is the final payout and cannot be treated as a milestone update."
          : "DEPLOY this escrow contract on Stellar Testnet.";

    const confirmed = window.confirm(
      `You are about to authorize an MPC signature and submit this transaction.

Action: ${action}

Signing wallet: ${signingWallet.address}
Contract ID: ${contractId || "Will be created by deployment"}
Transaction hash: ${transactionHash || "Not available"}

Continue?`,
    );

    if (!confirmed) return;

    setLoading(true);
    setMessage("Requesting Fystack MPC signature...");

    try {
      const response = await fetch("/api/escrow/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletId: signingWallet.id,
          unsignedXdr,
        }),
      });

      const json = await response.json();
      const result = unwrap(json);

      if (!response.ok) {
        throw new Error(
          result.error || "MPC signing request failed.",
        );
      }

      if (result.status === "error") {
        throw new Error(result.error || "MPC signing failed.");
      }

      setSigningId(result.id ?? "");
      setStatus(result.status ?? "signing");

      if (result.hash) {
        setTransactionHash(result.hash);
      }

      setMessage(
        result.status === "submitted"
          ? "Transaction submitted to Stellar RPC. Submission is not yet ledger confirmation."
          : "MPC signing request started. Check signing status.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Signing request failed.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function refreshSigningStatus() {
    if (!signingId) {
      setMessage("No signing request ID is available.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `/api/escrow/sign-status?id=${encodeURIComponent(signingId)}`,
        { cache: "no-store" }
      );

      const json = await response.json();
      const result = unwrap(json);

      if (!response.ok) {
        throw new Error(
          result.error || "Could not retrieve signing status."
        );
      }

      setStatus(result.status ?? "unknown");

      if (result.hash) {
        setTransactionHash(result.hash);
      }

      setMessage(
        result.status === "submitted"
          ? "Transaction submitted to Stellar RPC. Submission is not yet ledger confirmation."
          : result.status === "error"
            ? result.error || "Transaction signing failed."
            : `Current signing status: ${result.status ?? "unknown"}`
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Status check failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 p-6 text-slate-100">
      <header>
        <h1 className="text-3xl font-bold">PassPay Escrow</h1>
        <p className="mt-2 text-sm text-slate-400">
          Create and fund a protected single-release USDC escrow on Stellar Testnet.
        </p>
      </header>

      <section className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-5">
        <h2 className="text-xl font-semibold">1. Fystack Sender Wallet</h2>

        <button
          type="button"
          onClick={loadWallets}
          disabled={loading}
          className="rounded-lg bg-blue-600 px-5 py-3 font-medium disabled:opacity-50"
        >
          {loading ? "Loading..." : "Load Fystack wallets"}
        </button>

        {wallets.length > 0 && (
          <>
            <label className="block text-sm font-medium">
              Select sender wallet
            </label>

            <select
              value={walletId}
              onChange={(event) => setWalletId(event.target.value)}
              className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3"
            >
              <option value="">Select a wallet</option>
              {wallets
                .filter((wallet) => wallet.id && wallet.address)
                .map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name ?? "Wallet"} — {wallet.address}
                  </option>
                ))}
            </select>
          </>
        )}

        {selectedWallet && (
          <p className="break-all text-sm text-slate-400">
            Sender address: {selectedWallet.address}
          </p>
        )}

        <a
          href="/fystack-connect"
          className="inline-block text-sm text-blue-400 underline"
        >
          Connect or log in to Fystack
        </a>
      </section>

<section className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-5">
  <h2 className="text-xl font-semibold">
    2. Service Provider Wallet
  </h2>

  <label className="block text-sm font-medium">
    Select recipient/service provider wallet
  </label>

  <select
    value={serviceProviderWalletId}
    onChange={(event) =>
      setServiceProviderWalletId(event.target.value)
    }
    className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3"
  >
    <option value="">Select service provider wallet</option>
    {wallets
      .filter((wallet) => wallet.id && wallet.address)
      .map((wallet) => (
        <option key={wallet.id} value={wallet.id}>
          {wallet.name ?? "Wallet"} — {wallet.address}
        </option>
      ))}
  </select>

  {serviceProviderWallet && (
    <p className="break-all text-sm text-slate-400">
      Service provider address: {serviceProviderWallet.address}
    </p>
  )}
</section>


      <section className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-5">
        <h2 className="text-xl font-semibold">3. Escrow Details</h2>

        <div>
          <label className="mb-1 block text-sm">Escrow title</label>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm">Description</label>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3"
            rows={2}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm">Milestone description</label>
          <input
            value={milestone}
            onChange={(event) => setMilestone(event.target.value)}
            className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm">Amount (USDC)</label>
          <input
            type="number"
            min="0.0000001"
            step="0.0000001"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm">Recipient Stellar address</label>
          <input
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
            onChangeCapture={undefined}
            placeholder="G..."
            className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm">Dispute resolver address</label>
          <input
            value={resolver}
            onChange={(event) => setResolver(event.target.value)}
            placeholder="G..."
            className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm">Admin Stellar address</label>
          <input
            value={admin}
            onChange={(event) => setAdmin(event.target.value)}
            placeholder="G..."
            className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3"
          />
        </div>

        <p className="text-xs text-slate-400">
          Network: Stellar Testnet · Escrow: Single Release · Asset: USDC ·
          Platform fee: 0
        </p>

        <button
          type="button"
          onClick={deployAndValidate}
          disabled={loading || !selectedWallet}
          className="w-full rounded-lg bg-indigo-600 px-5 py-3 font-semibold disabled:opacity-50"
        >
          {loading ? "Processing..." : "Prepare and validate new escrow"}
        </button>
      </section>

      <section className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-5">
        <h2 className="text-xl font-semibold">4. Fund Escrow</h2>


        <p className="text-sm text-slate-400">
          Prepare a USDC funding transaction for an already-deployed escrow.
          The selected Fystack wallet will be the funding signer.
        </p>

        <div>
          <label className="mb-1 block text-sm">Deployed escrow contract ID</label>
          <input
            value={contractId}
            onChange={(event) => setContractId(event.target.value)}
            placeholder="C..."
            className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3"
          />
        </div>

        <p className="text-sm text-slate-400">
          Funding amount: {amount || "0"} USDC
        </p>

        <button
          type="button"
          onClick={fundAndValidate}
          disabled={loading || !selectedWallet || !contractId.trim()}
          className="w-full rounded-lg bg-indigo-600 px-5 py-3 font-semibold disabled:opacity-50"
        >
          {loading ? "Processing..." : "Prepare and validate funding"}
        </button>
      </section>

      <section className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-5">
        <h2 className="text-xl font-semibold">
          5. Milestone Review
        </h2>

        <p className="text-sm text-slate-400">
          The selected service-provider wallet will prepare a transaction
          marking milestone 0 as For Review.
        </p>

        <p className="break-all text-sm text-slate-400">
          Service provider: {serviceProviderWallet?.address ?? "Not selected"}
        </p>

        <button
          type="button"
          onClick={prepareMilestoneForReview}
          disabled={
            loading ||
            !serviceProviderWallet?.id ||
            !contractId.trim()
          }
          className="w-full rounded-lg bg-indigo-600 px-5 py-3 font-semibold disabled:opacity-50"
        >
          {loading ? "Processing..." : "Prepare milestone review"}
        </button>
      </section>

      <section className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-5">
        <h2 className="text-xl font-semibold">
          6. Milestone Approval
        </h2>

        <p className="text-sm text-slate-400">
          The sender/approver wallet will prepare an approval transaction
          for milestone 0.
        </p>

        <p className="break-all text-sm text-slate-400">
          Approver: {selectedWallet?.address ?? "Not selected"}
        </p>

        <button
          type="button"
          onClick={prepareApproval}
          disabled={
            loading ||
            !selectedWallet?.id ||
            !contractId.trim()
          }
          className="w-full rounded-lg bg-indigo-600 px-5 py-3 font-semibold disabled:opacity-50"
        >
          {loading ? "Processing..." : "Prepare milestone approval"}
        </button>
      </section>

      <section className="space-y-4 rounded-xl border border-amber-700 bg-slate-900 p-5">
        <h2 className="text-xl font-semibold">
          7. Release Escrow Funds
        </h2>

        <p className="text-sm text-slate-400">
          Prepare the final release transaction after all milestones
          have been approved.
        </p>

        <p className="break-all text-sm text-slate-400">
          Release signer: {selectedWallet?.address ?? "Not selected"}
        </p>

        <button
          type="button"
          onClick={prepareRelease}
          disabled={
            loading ||
            !selectedWallet?.id ||
            !contractId.trim()
          }
          className="w-full rounded-lg bg-amber-600 px-5 py-3 font-semibold disabled:opacity-50"
        >
          {loading ? "Processing..." : "Prepare escrow release"}
        </button>
      </section>



      {unsignedXdr && (
        <section className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-5">
          <h2 className="text-xl font-semibold">Transaction Review</h2>

{inspection && (
  <div className="space-y-2 rounded-lg border border-slate-700 bg-slate-950 p-4">
    <h3 className="font-semibold text-green-400">
      Transaction inspection passed
    </h3>
    <p className="text-sm">
      Network: {inspection.network}
    </p>
    <p className="text-sm">
      Source account: {inspection.sourceAccount}
    </p>
    <p className="text-sm">
      Operation count: {inspection.operationCount}
    </p>
    {inspection.operations?.map((operation: any, index: number) => (
      <div key={index} className="text-sm">
        <p>Operation: {operation.type}</p>
        <p>Function: {operation.functionName ?? "N/A"}</p>
        <p className="break-all">
          Contract: {operation.contractAddress ?? "N/A"}
        </p>
      </div>
    ))}
  </div>
)}


          <p className="text-sm font-medium text-blue-400">
  Transaction type:{" "}
  {transactionKind === "fund"
    ? "Escrow funding"
    : transactionKind === "milestone-status"
      ? "Milestone status update"
            : transactionKind === "approve"
        ? "Milestone approval"
        : transactionKind === "release"
          ? "Escrow fund release"
          : "Escrow deployment"}
</p>

          {validation && (
            <p className="text-sm text-green-400">{validation}</p>
          )}

          <div>
            <p className="text-sm text-slate-400">Contract ID</p>
            <p className="break-all text-sm">{contractId || "Pending deployment"}</p>
          </div>

          <div>
            <p className="text-sm text-slate-400">Transaction hash</p>
            <p className="break-all text-sm">
              {transactionHash || "Pending"}
            </p>
          </div>

         <p className="text-xs text-slate-400">
  {transactionKind === "fund"
    ? "This transaction will transfer the specified USDC amount from your selected wallet into the escrow contract if you authorize signing."
    : transactionKind === "milestone-status"
      ? "This transaction will mark milestone 0 as For Review using the selected service-provider wallet if you authorize signing."
           : transactionKind === "approve"
        ? "This transaction will approve milestone 0 using the selected approver wallet if you authorize signing."
        : transactionKind === "release"
          ? "This transaction will release the escrow funds to the configured receiver if you authorize signing."
          : "This transaction will deploy the escrow contract if you authorize signing."}
  {" "}It has not been submitted yet.
</p>

          <button
            type="button"
            onClick={signEscrow}
            disabled={loading || !validation || !!signingId}
            className="w-full rounded-lg bg-green-700 px-5 py-3 font-semibold disabled:opacity-50"
          >
            {loading ? "Processing..." : "Review and authorize MPC signing"}
          </button>
        </section>
      )}

      {signingId && (
        <section className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-5">
          <h2 className="text-xl font-semibold">Signing Status</h2>

          <p className="text-sm text-slate-400">
  Transaction type:{" "}
  {transactionKind === "fund"
    ? "Funding"
    : transactionKind === "milestone-status"
      ? "Milestone status update"
      : transactionKind === "approve"
        ? "Milestone approval"
        : transactionKind === "release"
          ? "Escrow fund release"
          : "Deployment"}
</p>

          <p className="break-all text-sm text-slate-400">
            Request ID: {signingId}
          </p>

          <p className="text-sm">
            Status: <strong>{status || "Unknown"}</strong>
          </p>

          <button
            type="button"
            onClick={refreshSigningStatus}
            disabled={loading}
            className="rounded-lg bg-blue-600 px-5 py-3 font-medium disabled:opacity-50"
          >
            Refresh signing status
          </button>
        </section>
      )}

      {message && (
        <p
          role="status"
          className="break-words rounded-lg border border-slate-700 bg-slate-900 p-4 text-sm"
        >
          {message}
        </p>
      )}
    </main>
  );
}
