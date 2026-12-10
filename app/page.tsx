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
import { QrPayTab } from "@/components/tabs/QrPayTab";
import { Icon } from "@/components/ui";

const TABS = [
  { id: "wallet", label: "Wallet", icon: "wallet" },
  { id: "escrow", label: "Send & Escrow", icon: "shield" },
  { id: "pay", label: "Pay Local QR", icon: "qr" },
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
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <TopBar
        passkeyAddress={passkeyAddress}
        fystackAddress={activeWallet?.address ?? ""}
      >
        <div
          role="tablist"
          aria-label="PassPay sections"
          className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-800 bg-slate-900/80 p-1"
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
                className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 sm:flex-row sm:gap-2 sm:text-sm ${
                  selected
                    ? "bg-blue-600 text-white shadow-md shadow-blue-900/40"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon name={tab.icon} className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </TopBar>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-6">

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
          <QrPayTab
            wallets={wallets}
            activeWalletId={activeWalletId}
            balances={balances}
          />
        </div>
      </main>

      <footer className="border-t border-slate-800/80 px-4 py-6 text-center text-xs text-slate-500">
        Stellar Testnet and sandbox services only. No real funds. Every
        transaction is reviewed before you sign it.
      </footer>
    </div>
  );
}
