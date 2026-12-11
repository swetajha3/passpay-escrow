import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { APP_LINKS } from "@/lib/links";

export const metadata: Metadata = {
  title: "Page not found",
  description: "This PassPay page doesn't exist. Go back to your wallet, escrows or QR payments.",
};

export default function NotFound() {
  return (
    <PageShell>
      <div className="mx-auto flex max-w-md flex-col gap-6 py-10">
        <div className="space-y-2">
          <h1 className="text-lg font-medium text-white">Page not found</h1>
          <p className="text-sm leading-relaxed text-slate-400">
            This address doesn&apos;t exist in PassPay. It may have been mistyped or
            moved. Your wallets and escrows are not affected.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex min-h-10 items-center justify-center rounded-lg bg-purple-600 px-4 text-[13px] font-medium text-on-accent transition hover:bg-purple-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-400"
        >
          Back to PassPay
        </Link>
        <nav aria-label="Popular pages">
          <p className="mb-2 text-sm text-slate-400">Or go straight to:</p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {APP_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="flex min-h-11 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/60 px-3 text-sm font-medium text-slate-200 transition hover:border-slate-700 hover:bg-slate-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </PageShell>
  );
}
