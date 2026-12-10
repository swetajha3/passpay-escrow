import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Connect Fystack",
  description:
    "Log in to your self-hosted Fystack MPC wallet to hold and move testnet USDC in PassPay. No private key is ever exposed.",
};

export default function FystackConnectLayout({ children }: LayoutProps<"/fystack-connect">) {
  return children;
}
