import { redirect } from "next/navigation";

// The standalone escrow page was replaced by the "Send & Escrow" tab.
// Its last version is preserved in Git history (commit 2319bae).
export default function EscrowPage() {
  redirect("/app#escrow");
}
