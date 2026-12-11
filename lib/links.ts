// Public project links used in the UI (navigation, contact, bug reports).
export const REPO_URL = "https://github.com/swetajha3/passpay-escrow";
export const ISSUES_URL = `${REPO_URL}/issues`;

export const CONTACT_EMAIL = "swetaj964@gmail.com";
export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("PassPay")}`;

/** Main sections. The home page's tabs live in the URL hash. */
export const APP_LINKS = [
  { href: "/app#wallet", label: "Wallet" },
  { href: "/app#escrow", label: "Send & Escrow" },
  { href: "/app#pay", label: "Pay Local QR" },
] as const;

/** Secondary pages. */
export const PAGE_LINKS = [
  { href: "/demo", label: "Send money demo" },
  { href: "/fystack-connect", label: "Log in to Fystack" },
  { href: "/app#faq", label: "Questions" },
] as const;

/** Year of the build, set in next.config.ts (keeps rendering deterministic). */
export const COPYRIGHT_YEAR = process.env.NEXT_PUBLIC_BUILD_YEAR ?? "2026";
