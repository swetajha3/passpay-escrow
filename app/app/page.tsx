"use client";

import { useState, useSyncExternalStore } from "react";
import { AppShell } from "@/components/AppShell";
import { WalletTab } from "@/components/tabs/WalletTab";
import { EscrowTab } from "@/components/tabs/EscrowTab";
import type { FystackWallet, WalletBalance } from "@/lib/fystack-wallets";
import { QrPayTab } from "@/components/tabs/QrPayTab";
import { BackToTop } from "@/components/BackToTop";
import { Faq } from "@/components/Faq";

const TABS = [
  { id: "wallet", label: "Wallet", icon: "wallet" },
  { id: "escrow", label: "Escrow", icon: "shield" },
  { id: "pay", label: "QR Pay", icon: "qr" },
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

  function selectTab(id: string) {
    history.replaceState(null, "", `#${id}`);
    // replaceState does not fire hashchange, so notify subscribers.
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    if (window.scrollY > 120) window.scrollTo({ top: 0 });
  }

  return (
    <AppShell
      tabs={{ items: TABS, active: activeTab, onSelect: selectTab }}
      wallets={{ passkey: passkeyAddress, fystack: activeWallet?.address ?? "" }}
      intro={
        <div className="animate-rise-in">
          <h1 className="text-shiny text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">
            Escrow-protected payments
          </h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-slate-400">
            Sign in with a passkey, lock USDC in a Stellar escrow until the work is approved, then spend it at
            local QR merchants.
          </p>
        </div>
      }
    >
      <p className="print-only mb-4 text-sm">
        PassPay record · Stellar Testnet and sandbox services, no real funds.
      </p>

      {/* Panels stay mounted so in-progress state survives switching sections. */}
      <section id="panel-wallet" role="tabpanel" aria-labelledby="tab-wallet" hidden={activeTab !== "wallet"}>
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
      </section>

      <section id="panel-escrow" role="tabpanel" aria-labelledby="tab-escrow" hidden={activeTab !== "escrow"}>
        <EscrowTab wallets={wallets} activeWalletId={activeWalletId} />
      </section>

      <section id="panel-pay" role="tabpanel" aria-labelledby="tab-pay" hidden={activeTab !== "pay"}>
        <QrPayTab wallets={wallets} activeWalletId={activeWalletId} balances={balances} />
      </section>

      <Faq />
      <BackToTop focusTargetId="main" />
    </AppShell>
  );
}
