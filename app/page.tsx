"use client";

import {
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { TopBar } from "@/components/TopBar";
import { WalletTab } from "@/components/tabs/WalletTab";
import { EscrowTab } from "@/components/tabs/EscrowTab";
import type { FystackWallet, WalletBalance } from "@/lib/fystack-wallets";
import { ComingSoonTab } from "@/components/tabs/ComingSoonTab";

const TABS = [
  { id: "wallet", label: "Wallet" },
  { id: "escrow", label: "Send & Escrow" },
  { id: "pay", label: "Pay Local QR" },
] as const;

type TabId = (typeof TABS)[number]["id"];


const DEFAULT_TAB: TabId = "wallet";

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function readTabFromHash(): TabId {
  const fromHash = window.location.hash.slice(1);
  return TABS.some((tab) => tab.id === fromHash)
    ? (fromHash as TabId)
    : DEFAULT_TAB;
}

export default function Home() {
  // The selected tab lives in the URL hash so a refresh keeps your place.
  const activeTab = useSyncExternalStore(
    subscribeToHash,
    readTabFromHash,
    () => DEFAULT_TAB,
  );
  const [passkeyAddress, setPasskeyAddress] = useState("");
  const [wallets, setWallets] = useState<FystackWallet[]>([]);
  const [activeWalletId, setActiveWalletId] = useState("");
  const [balances, setBalances] = useState<Record<string, WalletBalance>>({});
  const activeWallet = wallets.find((w) => w.id === activeWalletId);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function selectTab(id: TabId) {
    history.replaceState(null, "", `#${id}`);
    // replaceState does not fire hashchange, so notify subscribers.
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }

  // Arrow-key navigation between tabs (WAI-ARIA tabs pattern).
  function onTabKeyDown(event: KeyboardEvent, index: number) {
    const offset =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!offset) return;
    event.preventDefault();
    const next = (index + offset + TABS.length) % TABS.length;
    selectTab(TABS[next].id);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <TopBar
        passkeyAddress={passkeyAddress}
        fystackAddress={activeWallet?.address ?? ""}
      />

      <main className="mx-auto max-w-3xl px-4 pb-24 pt-4">
        <div
          role="tablist"
          aria-label="PassPay sections"
          className="mb-6 grid grid-cols-3 gap-1 rounded-xl bg-slate-900 p-1"
        >
          {TABS.map((tab, index) => {
            const selected = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => selectTab(tab.id)}
                onKeyDown={(event) => onTabKeyDown(event, index)}
                className={`rounded-lg px-2 py-3 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
                  selected
                    ? "bg-blue-600 text-white"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Panels stay mounted so in-progress state survives tab switches. */}
        <div
          role="tabpanel"
          id="panel-wallet"
          aria-labelledby="tab-wallet"
          hidden={activeTab !== "wallet"}
        >
          <WalletTab
            passkeyAddress={passkeyAddress}
            onPasskeyAddress={setPasskeyAddress}
            wallets={wallets}
            onWallets={setWallets}
            activeWalletId={activeWalletId}
            onActiveWalletId={setActiveWalletId}
            balances={balances}
            onBalances={setBalances}
          />
        </div>

        <div
          role="tabpanel"
          id="panel-escrow"
          aria-labelledby="tab-escrow"
          hidden={activeTab !== "escrow"}
        >
          <EscrowTab wallets={wallets} activeWalletId={activeWalletId} />
        </div>

        <div
          role="tabpanel"
          id="panel-pay"
          aria-labelledby="tab-pay"
          hidden={activeTab !== "pay"}
        >
          <ComingSoonTab
            title="Pay Local QR"
            description="Scan or paste a merchant QR (VietQR sandbox sample), get a 120-second quote, and pay with USDC. Built in Step 3, once the Gaian sandbox is reachable."
          />
        </div>
      </main>
    </div>
  );
}
