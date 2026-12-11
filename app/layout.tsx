import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter, Outfit, Space_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Rise In's type: Inter (body), Outfit (headings), Space Mono (numbers, addresses).
const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  weight: ["400", "700"],
  subsets: ["latin"],
});

// Display face for the landing page's title and tagline.
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "PassPay · Escrow-protected payments on Stellar",
    template: "%s · PassPay",
  },
  description:
    "Get paid safely from abroad and spend it locally. PassPay locks USDC in a Stellar escrow until the work is approved, signs in with a passkey (no seed phrase) and pays local merchant QR codes.",
  applicationName: "PassPay",
  openGraph: {
    title: "PassPay",
    description:
      "Seedless, escrow-protected USDC payments on Stellar, spendable at local QR merchants.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  colorScheme: "dark light",
};

/*
 * Runs before first paint so the saved theme never flashes. Dark is the
 * default. Printing always uses the light theme, then restores the choice.
 * Kept tiny and dependency-free; the toggle is components/ThemeToggle.tsx.
 */
const THEME_SCRIPT = `(function(){
var d=document.documentElement,k="passpay-theme";
function get(){try{return localStorage.getItem(k)==="light"?"light":"dark"}catch(e){return "dark"}}
d.dataset.theme=get();
addEventListener("beforeprint",function(){d.dataset.print=d.dataset.theme;d.dataset.theme="light"});
addEventListener("afterprint",function(){d.dataset.theme=d.dataset.print||get();delete d.dataset.print});
})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${inter.variable} ${outfit.variable} ${spaceMono.variable} ${cormorant.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
