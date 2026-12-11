import { CONTACT_EMAIL, CONTACT_MAILTO, ISSUES_URL } from "@/lib/links";

const QUESTIONS: { q: string; a: string }[] = [
  {
    q: "Is this real money?",
    a: "No. PassPay runs on the Stellar Testnet and sandbox services. The USDC here is test currency with no value, so you can try every step safely.",
  },
  {
    q: "Do I need a seed phrase or a wallet extension?",
    a: "No. You sign in with a passkey (Windows Hello, Face ID or fingerprint). USDC is held in Fystack MPC wallets, where the key is split across several nodes, so no private key is ever exposed.",
  },
  {
    q: "How does the escrow protect the freelancer and the client?",
    a: "The client locks USDC in a Trustless Work escrow contract on Stellar. The freelancer can see the money is there before starting. It is released only after the freelancer marks the work complete and the client approves it. If the two sides disagree, the escrow's dispute resolver decides.",
  },
  {
    q: "What is checked before I sign?",
    a: "Every transaction is decoded and compared with what you asked for: the contract, the function, the signer, the amount and the recipient. If any check fails, signing is blocked. Nothing is ever signed automatically; you confirm each signature yourself.",
  },
  {
    q: "Are there fees?",
    a: "Trustless Work keeps 0.3% when funds are released, so a 1 USDC escrow pays out 0.997 USDC. For QR payments, the quote shows the exchange rate and any fee before you pay.",
  },
  {
    q: "Why did my QR quote expire?",
    a: "Exchange rates move, so a quote is held for 120 seconds. If it runs out, get a new quote; nothing was charged.",
  },
  {
    q: "What is the difference between “submitted” and “confirmed”?",
    a: "Submitted means the network accepted the transaction for processing. PassPay only reports success once the change is confirmed on-chain (or by Gaian for QR payments).",
  },
];

export function Faq() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      data-print-hide
      className="mt-20 border-t border-slate-800/70 pt-10"
    >
      <h2 id="faq-heading" className="text-[15px] font-medium text-white">
        Questions
      </h2>
      <div className="mt-4 divide-y divide-slate-800/70">
        {QUESTIONS.map(({ q, a }) => (
          <details key={q} className="group py-1">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-3.5 text-[13px] text-slate-200 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 [&::-webkit-details-marker]:hidden">
              {q}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-slate-500 transition group-open:rotate-180"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </summary>
            <p className="max-w-prose pb-5 pr-8 text-[13px] leading-relaxed text-slate-400">{a}</p>
          </details>
        ))}
      </div>
      <p className="mt-6 text-[13px] text-slate-400">
        Something else, or found a bug?{" "}
        <a
          href={ISSUES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-purple-400 underline underline-offset-2 transition hover:text-purple-300"
        >
          Ask on GitHub<span className="sr-only"> (opens in a new tab)</span>
        </a>{" "}
        or email{" "}
        <a
          href={CONTACT_MAILTO}
          className="break-all font-medium text-purple-400 underline underline-offset-2 transition hover:text-purple-300"
        >
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </section>
  );
}
