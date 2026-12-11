"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Button, Icon } from "../ui";
import { useConfirm } from "../ConfirmDialog";

/* ══ Money swap demo ══════════════════════════════════════
   Adapted from an asset-swap component: two rounded slabs, one over
   the other, each holding a currency and an amount, with an arrow on
   the seam saying which way the money goes. Press the arrow and it
   turns to point the other way; the slabs stay put and only the
   "You pay" / "They receive" labels follow the direction.

   - The arrow keeps turning one way: half a turn per press, counted
     up, so the second press carries on round instead of unwinding.
   - The slab is the picker: press a currency and its slab grows over
     the whole block; the list loads inside it, pick one and it shrinks
     back. Picking the currency on the other slab swaps the two.

   Changes from the original: CSS transitions instead of framer-motion
   (no new packages), PassPay icons instead of lucide, USDC and local
   currencies instead of crypto coins, an editable amount, and a
   simulated review step. Rates are illustrative; nothing is sent. */

const CARD = 124;
const GAP = 3;
const PITCH = CARD + GAP;
const H = CARD * 2 + GAP;

/** Example fee, matching Trustless Work's 0.3% release fee. */
const FEE = 0.003;

/* Motion curves (CSS stand-ins for the original springs). */
const GROW = "cubic-bezier(0.3, 1.12, 0.45, 1)"; // firm, a breath of overshoot
const FLAT = "cubic-bezier(0.2, 0.8, 0.2, 1)"; // no overshoot: scale must not invert
const TURN = "cubic-bezier(0.34, 1.4, 0.64, 1)"; // the arrow's bounce

/** price: USD per unit (illustrative), dp: decimals shown, lot: default amount */
type Money = { sym: string; name: string; price: number; dp: number; lot: number; logo: ReactNode };

/* Flags as flat shapes on a 32 grid, clipped to a circle. USD and EUR
   come from the circle-flags set (MIT, HatScripts) as images, because
   each masks itself with id "a" and inlining several would collide. */
const FLAG_IMG: Record<string, string> = {
  USD: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI1MTIiIGhlaWdodD0iNTEyIiB2aWV3Qm94PSIwIDAgNTEyIDUxMiI+PG1hc2sgaWQ9ImEiPjxjaXJjbGUgY3g9IjI1NiIgY3k9IjI1NiIgcj0iMjU2IiBmaWxsPSIjZmZmIi8+PC9tYXNrPjxnIG1hc2s9InVybCgjYSkiPjxwYXRoIGZpbGw9IiNlZWUiIGQ9Ik0yNTYgMGgyNTZ2NjRsLTMyIDMyIDMyIDMydjY0bC0zMiAzMiAzMiAzMnY2NGwtMzIgMzIgMzIgMzJ2NjRsLTI1NiAzMkwwIDQ0OHYtNjRsMzItMzItMzItMzJ2LTY0eiIvPjxwYXRoIGZpbGw9IiNkODAwMjciIGQ9Ik0yMjQgNjRoMjg4djY0SDIyNFptMCAxMjhoMjg4djY0SDI1NlpNMCAzMjBoNTEydjY0SDBabTAgMTI4aDUxMnY2NEgwWiIvPjxwYXRoIGZpbGw9IiMwMDUyYjQiIGQ9Ik0wIDBoMjU2djI1NkgwWiIvPjxwYXRoIGZpbGw9IiNlZWUiIGQ9Im0xODcgMjQzIDU3LTQxaC03MGw1NyA0MS0yMi02N3ptLTgxIDAgNTctNDFIOTNsNTcgNDEtMjItNjd6bS04MSAwIDU3LTQxSDEybDU3IDQxLTIyLTY3em0xNjItODEgNTctNDFoLTcwbDU3IDQxLTIyLTY3em0tODEgMCA1Ny00MUg5M2w1NyA0MS0yMi02N3ptLTgxIDAgNTctNDFIMTJsNTcgNDEtMjItNjdabTE2Mi04MiA1Ny00MWgtNzBsNTcgNDEtMjItNjdabS04MSAwIDU3LTQxSDkzbDU3IDQxLTIyLTY3em0tODEgMCA1Ny00MUgxMmw1NyA0MS0yMi02N1oiLz48L2c+PC9zdmc+",
  EUR: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI1MTIiIGhlaWdodD0iNTEyIiB2aWV3Qm94PSIwIDAgNTEyIDUxMiI+PG1hc2sgaWQ9ImEiPjxjaXJjbGUgY3g9IjI1NiIgY3k9IjI1NiIgcj0iMjU2IiBmaWxsPSIjZmZmIi8+PC9tYXNrPjxnIG1hc2s9InVybCgjYSkiPjxwYXRoIGZpbGw9IiMwMDUyYjQiIGQ9Ik0wIDBoNTEydjUxMkgweiIvPjxwYXRoIGZpbGw9IiNmZmRhNDQiIGQ9Im0yNTYgMTAwLjIgOC4zIDI1LjVIMjkxbC0yMS43IDE1LjcgOC4zIDI1LjYtMjEuNy0xNS44LTIxLjcgMTUuOCA4LjMtMjUuNi0yMS43LTE1LjdoMjYuOHptLTExMC4yIDQ1LjYgMjQgMTIuMiAxOC45LTE5LTQuMiAyNi41IDIzLjkgMTIuMi0yNi41IDQuMi00LjIgMjYuNS0xMi4yLTI0LTI2LjUgNC4zIDE5LTE5ek0xMDAuMiAyNTZsMjUuNS04LjNWMjIxbDE1LjcgMjEuNyAyNS42LTguMy0xNS44IDIxLjcgMTUuOCAyMS43LTI1LjYtOC4zLTE1LjcgMjEuN3YtMjYuOHptNDUuNiAxMTAuMiAxMi4yLTI0LTE5LTE4LjkgMjYuNSA0LjIgMTIuMi0yMy45IDQuMiAyNi41IDI2LjUgNC4yLTI0IDEyLjIgNC4zIDI2LjUtMTktMTl6TTI1NiA0MTEuOGwtOC4zLTI1LjVIMjIxbDIxLjctMTUuNy04LjMtMjUuNiAyMS43IDE1LjggMjEuNy0xNS44LTguMyAyNS42IDIxLjcgMTUuN2gtMjYuOHptMTEwLjItNDUuNi0yNC0xMi4yLTE4LjkgMTkgNC4yLTI2LjUtMjMuOS0xMi4yIDI2LjUtNC4yIDQuMi0yNi41IDEyLjIgMjQgMjYuNS00LjMtMTkgMTl6TTQxMS44IDI1NmwtMjUuNSA4LjNWMjkxbC0xNS43LTIxLjctMjUuNiA4LjMgMTUuOC0yMS43LTE1LjgtMjEuNyAyNS42IDguMyAxNS43LTIxLjd2MjYuOHptLTQ1LjYtMTEwLjItMTIuMiAyNCAxOSAxOC45LTI2LjUtNC4yLTEyLjIgMjMuOS00LjItMjYuNS0yNi41LTQuMiAyNC0xMi4yLTQuMy0yNi41IDE5IDE5eiIvPjwvZz48L3N2Zz4=",
};

/** Shapes clipped to the coin circle; ids are per symbol, identical content. */
function clipped(sym: string, shapes: ReactNode) {
  const id = `swp-clip-${sym}`;
  return (
    <>
      <clipPath id={id}>
        <circle cx="16" cy="16" r="16" />
      </clipPath>
      <g clipPath={`url(#${id})`}>{shapes}</g>
    </>
  );
}

const CURRENCIES: Money[] = [
  {
    sym: "USDC", name: "USD Coin (Stellar)", price: 1, dp: 2, lot: 100,
    logo: (
      <>
        <circle cx="16" cy="16" r="16" fill="#2775CA" />
        <text x="16" y="21.5" textAnchor="middle" fontSize="16" fontWeight="700" fill="#fff" fontFamily="system-ui, sans-serif">
          $
        </text>
      </>
    ),
  },
  {
    sym: "VND", name: "Vietnamese Dong", price: 1 / 25450, dp: 0, lot: 2_500_000,
    logo: (
      <>
        <circle cx="16" cy="16" r="16" fill="#DA251D" />
        <path
          fill="#FFDA44"
          d="M16 8l1.8 5.53h5.81l-4.7 3.41 1.8 5.53L16 19.06l-4.7 3.41 1.8-5.53-4.7-3.41h5.81z"
        />
      </>
    ),
  },
  {
    sym: "THB", name: "Thai Baht", price: 1 / 34.5, dp: 2, lot: 3_500,
    logo: clipped(
      "THB",
      <>
        <rect width="32" height="32" fill="#A51931" />
        <rect y="5.33" width="32" height="21.34" fill="#F4F5F8" />
        <rect y="10.67" width="32" height="10.66" fill="#2D2A4A" />
      </>,
    ),
  },
  {
    sym: "IDR", name: "Indonesian Rupiah", price: 1 / 16000, dp: 0, lot: 1_600_000,
    logo: clipped(
      "IDR",
      <>
        <rect width="32" height="16" fill="#CE1126" />
        <rect y="16" width="32" height="16" fill="#EEEEEE" />
      </>,
    ),
  },
  {
    sym: "USD", name: "US Dollar", price: 1, dp: 2, lot: 100,
    logo: <image href={FLAG_IMG.USD} width="32" height="32" />,
  },
  {
    sym: "EUR", name: "Euro", price: 1.08, dp: 2, lot: 100,
    logo: <image href={FLAG_IMG.EUR} width="32" height="32" />,
  },
];

const BY = Object.fromEntries(CURRENCIES.map((c) => [c.sym, c])) as Record<string, Money>;

const units = (n: number, c: Money) =>
  n.toLocaleString("en-US", { minimumFractionDigits: c.dp, maximumFractionDigits: c.dp });
const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const lotText = (sym: string) => String(BY[sym].lot);

function Logo({ money, size }: { money: Money; size: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" className="shrink-0 rounded-full ring-1 ring-black/10">
      {money.logo}
    </svg>
  );
}

export function SwapDemo() {
  /* the currency in each slab, top then bottom: a client pays USDC,
     the freelancer spends Vietnamese dong */
  const [coins, setCoins] = useState<[string, string]>(["USDC", "VND"]);
  /* presses so far: even, the arrow points down (top slab pays) */
  const [turns, setTurns] = useState(0);
  /* which slab is open as the picker */
  const [pick, setPick] = useState<number | null>(null);
  /* which slab is drawn on top: stays raised until it has shrunk home */
  const [lifted, setLifted] = useState<number | null>(null);
  const [amount, setAmount] = useState(lotText("USDC"));
  const [result, setResult] = useState("");
  const { confirm, confirmDialog } = useConfirm();

  const coinButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const firstRow = useRef<HTMLButtonElement | null>(null);

  const payer = turns % 2 === 1 ? 1 : 0;
  const paid = BY[coins[payer]];
  const received = BY[coins[1 - payer]];
  const payAmount = Number(amount);
  const valid = Number.isFinite(payAmount) && payAmount > 0;
  const value = valid ? payAmount * paid.price : 0;
  const receiveAmount = (value * (1 - FEE)) / received.price;
  const rate = paid.price / received.price;
  /* show the rate the readable way round: "1 USDC = 25,450 VND", never "1 VND = 0.00 USDC" */
  const rateText =
    rate >= 1
      ? `1 ${paid.sym} = ${units(rate, received)} ${received.sym}`
      : `1 ${received.sym} = ${units(1 / rate, paid)} ${paid.sym}`;

  function open(slot: number) {
    setPick(slot);
    setLifted(slot);
    setResult("");
  }

  function close() {
    const slot = pick;
    setPick(null);
    if (slot !== null) coinButtons.current[slot]?.focus({ preventScroll: true });
  }

  function choose(sym: string) {
    if (pick === null) return;
    const slot = pick;
    const other = 1 - slot;
    const next: [string, string] = [coins[0], coins[1]];
    /* the currency already on the other slab trades places */
    if (coins[other] === sym) next[other] = coins[slot];
    next[slot] = sym;
    if (next[payer] !== coins[payer]) setAmount(lotText(next[payer]));
    setCoins(next);
    close();
  }

  function flip() {
    setTurns((n) => n + 1);
    setAmount(lotText(coins[1 - payer]));
    setResult("");
  }

  /* Escape shuts the picker; the first option takes focus when it opens */
  useEffect(() => {
    if (pick === null) return;
    firstRow.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPick(null);
        coinButtons.current[pick]?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pick]);

  async function review() {
    if (!valid) return;
    const ok = await confirm({
      title: "Review this demo payment",
      message: "This is a simulation with illustrative rates. Nothing is signed or sent.",
      rows: [
        { label: "You pay", value: `${units(payAmount, paid)} ${paid.sym}` },
        { label: "They receive", value: `${units(receiveAmount, received)} ${received.sym}` },
        { label: "Rate", value: rateText },
        { label: "Fee (0.3%)", value: `${units(payAmount * FEE, paid)} ${paid.sym}` },
        { label: "Network", value: "Demo only" },
      ],
      confirmLabel: "Simulate payment",
    });
    if (ok) {
      setResult(
        `Simulated: ${units(payAmount, paid)} ${paid.sym} → ${units(receiveAmount, received)} ${received.sym}. No transaction was created.`,
      );
    }
  }

  return (
    <div className="w-full max-w-[380px] space-y-4">
      <div className="relative w-full" style={{ height: H }}>
        {coins.map((sym, i) => {
          const money = BY[sym];
          const on = pick === i;
          const squeezed = pick !== null && !on;
          const role = i === payer ? "You pay" : "They receive";
          const isPayer = i === payer;
          return (
            <div
              key={i}
              role={on ? "dialog" : undefined}
              aria-label={on ? `${role}: choose a currency` : undefined}
              inert={squeezed}
              onTransitionEnd={(e) => {
                if (e.target === e.currentTarget && e.propertyName === "height" && pick === null) {
                  setLifted((l) => (l === i ? null : l));
                }
              }}
              className="absolute inset-x-0 overflow-hidden rounded-[20px] border border-slate-800 bg-slate-900 shadow-sm shadow-black/10"
              style={{
                top: on ? 0 : i * PITCH,
                height: on ? H : CARD,
                zIndex: lifted === i ? 20 : 1,
                transform: `scaleY(${squeezed ? 0.02 : 1})`,
                transformOrigin: i === 0 ? "50% 0%" : "50% 100%",
                opacity: squeezed ? 0 : 1,
                transition: [
                  `top 600ms ${GROW}`,
                  `height 600ms ${GROW}`,
                  `transform 600ms ${FLAT}`,
                  squeezed ? "opacity 160ms ease 100ms" : "opacity 220ms ease 60ms",
                ].join(", "),
              }}
            >
              {/* the slab's face, pinned to the edge it grows away from */}
              <div
                aria-hidden={on || undefined}
                className="absolute inset-x-0 flex items-center gap-3 px-5"
                style={{
                  ...(i === 0 ? { top: 0 } : { bottom: 0 }),
                  height: CARD,
                  opacity: on ? 0 : 1,
                  transition: on ? "opacity 160ms ease" : "opacity 220ms ease 140ms",
                }}
              >
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-slate-400">{role}</span>
                  {isPayer ? (
                    <input
                      value={amount}
                      inputMode="decimal"
                      aria-label={`Amount you pay in ${money.sym}`}
                      tabIndex={pick === null ? 0 : -1}
                      onChange={(e) => {
                        setAmount(e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1"));
                        setResult("");
                      }}
                      className="tabular mt-1 w-full bg-transparent text-3xl font-semibold tracking-tight text-white outline-none"
                    />
                  ) : (
                    <output className="tabular mt-1 block truncate text-3xl font-semibold tracking-tight text-white" aria-live="polite">
                      {valid ? units(receiveAmount, money) : "0"}
                    </output>
                  )}
                  <span className="tabular mt-0.5 block text-sm text-slate-500">
                    ≈ {usd(isPayer ? value : value * (1 - FEE))}
                  </span>
                </div>
                <button
                  ref={(el) => {
                    coinButtons.current[i] = el;
                  }}
                  type="button"
                  onClick={() => open(i)}
                  tabIndex={pick === null ? 0 : -1}
                  aria-label={`${money.name}. Choose another currency`}
                  className="flex shrink-0 items-center gap-2 rounded-full border border-slate-700 bg-slate-950/60 py-1.5 pl-1.5 pr-3 text-sm font-semibold text-slate-100 transition hover:border-slate-600 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-400"
                >
                  <Logo money={money} size={24} />
                  {money.sym}
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-slate-400" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
              </div>

              {/* the list loads inside once the slab is opening */}
              {on && (
                <div className="absolute inset-0 flex flex-col p-2" style={{ animation: "fade-in 220ms ease 100ms both" }}>
                  <div className="flex items-center justify-between px-3 pb-1 pt-2">
                    <span className="text-xs font-medium text-slate-400">{role}</span>
                    <button
                      type="button"
                      onClick={close}
                      aria-label="Close"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400"
                    >
                      <Icon name="x" className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto">
                    {CURRENCIES.map((c, index) => (
                      <button
                        key={c.sym}
                        ref={index === 0 ? firstRow : undefined}
                        type="button"
                        onClick={() => choose(c.sym)}
                        aria-current={coins[i] === c.sym || undefined}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition hover:bg-slate-800 focus-visible:bg-slate-800 focus-visible:outline-none"
                      >
                        <Logo money={c} size={24} />
                        <span className="w-12 font-semibold text-white">{c.sym}</span>
                        <span className="min-w-0 flex-1 truncate text-slate-400">{c.name}</span>
                        {coins[i] === c.sym && <Icon name="check" className="h-4 w-4 text-purple-400" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* the arrow on the seam: leaves while a slab is open */}
        <div
          className="absolute left-1/2 z-10"
          style={{
            top: CARD + GAP / 2 - 22,
            marginLeft: -22,
            transform: `scale(${lifted === null ? 1 : 0.5})`,
            opacity: lifted === null ? 1 : 0,
            transition:
              lifted === null
                ? `transform 420ms ${TURN}, opacity 180ms ease`
                : "transform 160ms ease, opacity 100ms ease",
          }}
        >
          <button
            type="button"
            onClick={flip}
            tabIndex={pick === null ? 0 : -1}
            aria-label={`Paying ${coins[payer]} for ${coins[1 - payer]}. Reverse direction`}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border-4 border-[var(--background)] bg-slate-800 text-slate-100 transition-[scale,background-color] hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-400 active:scale-90"
          >
            <span
              className="flex"
              style={{ transform: `rotate(${turns * 180}deg)`, transition: `transform 600ms ${TURN}` }}
            >
              <Icon name="arrowDown" className="h-[18px] w-[18px]" />
            </span>
          </button>
        </div>
      </div>

      <dl className="tabular space-y-1.5 px-1 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-slate-400">Rate</dt>
          <dd className="text-slate-200">{rateText}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-400">Fee (0.3%)</dt>
          <dd className="text-slate-200">
            {valid ? units(payAmount * FEE, paid) : "0"} {paid.sym}
          </dd>
        </div>
      </dl>

      <Button onClick={review} disabled={!valid} className="w-full">
        Review payment
      </Button>

      {result && <Alert tone="success">{result}</Alert>}
      {confirmDialog}
    </div>
  );
}
