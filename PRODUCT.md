# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: freelancers and remote service providers in Southeast Asia (Vietnam first) who are paid by clients abroad. They want to know the money is really there before they start work. Once the work is approved, they want to spend it locally right away, without waiting days for a bank transfer.

The other role in every payment is the overseas client (the sender). The client creates the escrow, funds it, approves the milestone and releases the funds. Both sides use the same app, under different escrow roles.

## Product Purpose

PassPay is a seedless payment app on Stellar:

1. The client locks USDC in a non-custodial single-release escrow (Trustless Work).
2. The freelancer marks the milestone complete, and the client approves it.
3. The funds release to the freelancer.
4. The freelancer spends the funds immediately by paying a local merchant QR (VietQR via Gaian).

Success means a freelancer gets paid safely and spends the money locally within minutes. Neither side needs crypto knowledge.

## Positioning

PassPay combines three promises that matter equally:

- **Safe:** funds sit in escrow, and no one can cheat. Every transaction is decoded and checked before the user signs it.
- **Easy:** passkey sign-in with Windows Hello, Face ID or fingerprint. There is no seed phrase, no extension, and no XLM needed upfront.
- **Fast:** released USDC can be spent at a local shop by QR straight away.

The differentiator is the combination of all three: escrow protection, seedless onboarding, and instant local QR spending.

## Operating Context

- **Stellar Testnet and sandbox services.**
- **Wallets:** a Passkey Kit smart wallet (`C…`) gives seedless identity. Fystack self-hosted MPC wallets (`G…`) hold and move USDC.
- **Escrow and payments:** Trustless Work prepares the escrow transactions. Gaian v2 handles QR quotes and orders.
- **Every signature follows the same order:** prepare → validate → inspect → review checklist → explicit confirmation → MPC sign → verify the change on-chain.
- **Today's interface** is a single page with three tabs (Wallet · Send & Escrow · Pay Local QR) and a separate Fystack login page.
- **Built for** the Stellar "Build Your Bridge" hackathon (submission Dec 20, 2026; Demo Day Dec 30, 2026).

## Capabilities and Constraints

- **Escrow lifecycle:** create → fund → mark complete → approve → release. This was verified end to end on testnet, with a 5-step progress view, status badges and history.
- **Review checks gate signing:** each transaction must pass all its checks, and signing is blocked if any check fails. Nothing is ever signed automatically.
- **QR payments:** parse QR → 120-second quote → order → payment review → sign → verify → status tracking. These are built but not yet tested against live Gaian, because the sandbox was down.
- **Testnet only:** amounts are testnet USDC. Trustless Work deducts a 0.3% fee on release.
- **Secrets stay server-side.** Users never see a seed phrase or private key.
- **Out of scope:** Gaian Direct Bank Transfer, which is production-only. Dispute flows are configured but not exercised yet.
- **Open decision:** the path from testnet demo to production (mainnet, real KYC, production Gaian) is not defined yet.

## Brand Commitments

- Name: **PassPay**.
- Product language: "seedless", "escrow-protected", "local QR".
- Always be honest about network state: it is testnet and sandbox, with no real funds.
- **Standing visual preference (updated 2026-12-11):** premium, cinematic dark fintech in the spirit of Stripe, Phantom, Wise, Linear and macOS, using the Aura landing page as a visual reference only. A looping background video sits under a dark overlay with fine grain; it is hidden in light mode, with reduced motion and in print. Panels are liquid glass (2.5% white, 12px blur, a fine inset highlight and a gradient hairline). Palette: #0C0C0C and #101114 backgrounds, white text at 100/60/40%, brand blue #3D81E3 for primary actions, cyan #00D2FF and #A4F4FD used sparingly. The single most important action may be a white button. A cyan-blue shimmer appears only on the main headings. Inter throughout (400 body, 500 labels, 600 buttons, 700 headings, 800-900 display); Space Mono only for addresses, amounts and hashes. Emerald means completed or released, amber means pending, and rose means expired or disputed. Content sits in a max-w-6xl column with fine vertical guides on desktop. Motion is restrained.

## Evidence on Hand

- A verified testnet escrow run with real transaction hashes, listed in `README.md` under "Verified testnet run".
- Gaian's sandbox VietQR sample string.
- No real users, testimonials, metrics or press exist yet. Do not invent any.

## Product Principles

1. **Never surprise the signer.** Show exactly what will happen (amounts, recipient, network) before any signature, and block it if anything doesn't match.
2. **No crypto knowledge required.** Use plain language and familiar checkout patterns, and keep technical detail available but secondary.
3. **Truthful state.** "Submitted" is not "done". Only show success after it's confirmed on-chain or by Gaian.
4. **The freelancer's path from paid to spent should be short.**
5. **This is a long-term product, not a throwaway demo.** Hackathon shortcuts must not compromise safety.

## Accessibility & Inclusion

Mobile-first web. Keyboard-accessible tabs, labelled form fields, status announcements for screen readers, and support for reduced motion are already in place, and future work keeps them. No formal standard has been set yet; WCAG 2.2 AA is a sensible target.
