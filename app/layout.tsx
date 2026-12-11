import type { Metadata, Viewport } from "next";
import { Inter, Space_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Inter for everything (400 body, 500 labels, 600 buttons, 700 headings,
// 800-900 display); Space Mono only for addresses, amounts and hashes.
const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  weight: ["400", "700"],
  subsets: ["latin"],
});

const BACKGROUND_VIDEO =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260508_064122_c4750c0e-7476-4b44-94a2-a85a65c63bf2.mp4";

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
  themeColor: "#0c0c0c",
  colorScheme: "dark",
};

/*
 * PassPay is dark only. The light theme is kept for printing: the page
 * switches to it just before printing and back afterwards. The old saved
 * choice from the removed theme toggle is cleared.
 */
const THEME_SCRIPT = `(function(){
var d=document.documentElement;
try{localStorage.removeItem("passpay-theme")}catch(e){}
d.dataset.theme="dark";
addEventListener("beforeprint",function(){d.dataset.theme="light"});
addEventListener("afterprint",function(){d.dataset.theme="dark"});
})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${inter.variable} ${spaceMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        {/* Cinematic background: decorative only, behind everything, never
            clickable. The body's dark fill shows if the video cannot load. */}
        <video
          className="bg-video"
          src={BACKGROUND_VIDEO}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          aria-hidden="true"
          tabIndex={-1}
          disablePictureInPicture
        />
        <div className="bg-overlay" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
