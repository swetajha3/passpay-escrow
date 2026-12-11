import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { SwapDemo } from "@/components/demo/SwapDemo";

export const metadata: Metadata = {
  title: "Rate preview",
  description:
    "Try an interactive demo of paying in USDC while the other side receives Vietnamese dong, Thai baht or another currency. Illustrative rates; nothing is sent.",
};

export default function DemoPage() {
  return (
    <PageShell>
      <div className="mx-auto flex w-full max-w-[380px] flex-col gap-6">
        <div className="space-y-2">
          <h1 className="text-lg font-medium tracking-tight text-white">Rate preview</h1>
          <p className="text-sm leading-relaxed text-slate-400">
            See what a USDC payment becomes in local currency, fee included.
            Rates are illustrative and nothing is signed or sent.
          </p>
        </div>
        <SwapDemo />
      </div>
    </PageShell>
  );
}
