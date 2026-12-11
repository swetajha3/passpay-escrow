# PassPay Escrow

**Seedless payments with escrow protection and instant local QR spending on Stellar.**

Built for the Stellar *Build Your Bridge* hackathon. Everything runs on **Stellar Testnet** and sandbox services.

PassPay is meant to feel like a normal checkout, not a crypto tool:

1. **Seedless sign-in.** Users sign in with a passkey (Windows Hello, Face ID or fingerprint). There is no seed phrase and no browser extension, and no XLM is needed upfront.
2. **An escrow "waiting room".** The sender locks USDC in a non-custodial single-release escrow. Funds unlock only when the milestone is approved, and a dispute resolver is configured for disagreements.
3. **Local QR spending.** The receiver spends the released USDC by paying a local merchant QR code (VietQR via Gaian), instead of waiting days for a bank transfer.

---

## Status

| Area | Status |
|---|---|
| 3-tab app shell (Wallet · Send & Escrow · Pay Local QR) | ✅ Done |
| Fystack MPC wallets: load, choose active wallet, USDC/XLM balances | ✅ Done |
| Trustless Work escrow: create → fund → mark complete → approve → release | ✅ **Verified end to end on testnet** |
| Transaction review before every signature | ✅ Done |
| Passkey smart wallet: create / sign in, fee-sponsored deploy | ✅ Wallet creation verified in Chrome on Windows |
| Gaian QR payments: parse QR → 120 s quote → order → review → sign → verify → status | 🟡 Built against Gaian's v2 docs; payment review tested with mock orders. **Not yet tested live:** the Gaian sandbox currently returns HTTP 500 for every request, including invalid keys |

### Verified testnet run

A complete escrow lifecycle was run from the **Send & Escrow** tab, with every transaction reviewed and signed by the user:

| Step | Transaction |
|---|---|
| Deploy | [`42c5c413…`](https://stellar.expert/explorer/testnet/tx/42c5c413a97f6c800b8e49a3e4375c22975fd7d9e7c8b1ebd6493c902fd07275) |
| Fund 1 USDC | [`73d5694a…`](https://stellar.expert/explorer/testnet/tx/73d5694a03f756045a1c8d040561f66be738682dfaea4fe62167239a0f4d0d39) |
| Mark milestone complete | [`93867877…`](https://stellar.expert/explorer/testnet/tx/93867877ff00b99fb0f2795f270593e7b628e1f5e252eb0bbb51ff26d15a434a) |
| Approve milestone | [`18294272…`](https://stellar.expert/explorer/testnet/tx/18294272a1d7e5d9e61534de6fb72e31ad2040ba2bc36f21f41b6b38b6ed2d6c) |
| Release to receiver | [`ba5748e5…`](https://stellar.expert/explorer/testnet/tx/ba5748e5790cb3d2b9c08f5a2730eeb02bd94f3116f6869fcbbad49f166f80f1) |

Escrow contract: [`CCXMH2IO…S3E5TKT6`](https://stellar.expert/explorer/testnet/contract/CCXMH2IOIADIPFWTVZXOZ2CQHTKJ42PHNIIUZZDDOHZ3ZPQCS3E5TKT6). The receiver got **0.997 USDC**, because Trustless Work deducts a 0.3% service fee.

---

## Architecture

```
Browser (Next.js client components)
 ├─ Passkey Kit ............ WebAuthn ceremonies, smart-wallet (C…) identity
 ├─ UI state, review screens, polling
 └─ calls only our own /api routes ──────────────┐
                                                 ▼
Next.js server (/app/api/*)  ← all secrets live here
 ├─ /api/passkey/send ........ PasskeyServer + relayer (fee-sponsored submit)
 ├─ /api/fystack/*, /api/escrow/{validate,sign,sign-status}
 │      └─ proxies to the self-hosted Fystack MPC backend (session cookie)
 ├─ /api/trustless-work/* .... prepares unsigned escrow XDR, diagnose, inspect
 └─ /api/gaian/* ............. HMAC-signed Gaian v2 requests
                                                 ▼
External: Stellar Testnet RPC/Horizon · Fystack MPC nodes · Trustless Work API · Gaian sandbox
```

**Who signs what?**
- The **passkey smart wallet** (`C…`) is the user's seedless identity.
- **Fystack MPC wallets** (`G…`) hold and move USDC. Trustless Work and Gaian both produce classic Stellar transactions that need a `G…` source account. Fystack splits each key across MPC nodes, so no private key or seed phrase ever reaches the user or the browser.

### Every transaction is reviewed before signing

No transaction is signed automatically. Each escrow action follows the same path:

1. **Re-check live state.** Fresh escrow data comes from the Trustless Work diagnose API. Signing is blocked if, for example, the escrow is already funded, already released, in dispute, or not yet approved, or if the chosen wallet doesn't hold the required role.
2. **Prepare.** Trustless Work returns an *unsigned* transaction.
3. **Validate.** Fystack checks that the selected wallet owns the source account.
4. **Inspect.** Our server decodes the transaction, including the contract arguments.
5. **Review.** The UI shows a ✓/✗ list. Every check must pass or the sign button stays disabled:
   - exactly one operation; the expected contract and function; the selected wallet as source
   - **fund:** the exact amount in stroops, and the receiver unchanged
   - **mark complete / approve:** milestone 0 only
   - **release:** the release signer, plus a highlighted payout box showing amount and receiver
   - **deploy:** 14 checks covering the deployer contract, amount, USDC asset, fee, every role and the milestone
6. **Confirm.** A popup summarises the action, and only then is the MPC signature requested.
7. **Verify on-chain.** "Submitted" isn't treated as success. The app waits until the escrow itself shows the change.

**QR payments get the same treatment.** Before a Gaian payment can be signed, the review requires all of the following:
- exactly one operation
- sent from your wallet, with no operation-level source override
- **testnet USDC from the Circle testnet issuer**, so a mainnet payment is always blocked
- Gaian's deposit address
- the exact quoted amount
- Gaian's order memo
- an order that hasn't expired

Both a classic `payment` and a USDC contract `transfer` are accepted. Gaian's docs don't say which one the sandbox produces.

The expected contract calls were confirmed against real testnet transactions:
`fund_escrow`, `change_milestone_status`, `approve_milestones`, `release_funds`, and `tw_new_single_release_escrow` on the Trustless Work deployer.

---

## Security model

- **Secrets stay on the server.** These are only read in server code:
  - relayer key
  - Fystack credentials
  - Trustless Work API key
  - Gaian HMAC secret

  `lib/gaian.ts` and `lib/env.ts` refuse to load in a browser. Only `NEXT_PUBLIC_*` values reach the client: the RPC URL, network passphrase and wallet WASM hash.
- **Fystack session.** The cookie is `HttpOnly` and `SameSite=Lax`, so page scripts can't read it and other sites can't send it with cross-site POSTs.
- **Configuration errors list variable names only, never values.**
- **`.env.local` is git-ignored.** `.env.example` lists the names.

### Known limitations (hackathon MVP)

- The transaction review runs in the browser. The Fystack backend's escrow signer only checks wallet ownership, so a production version should repeat the inspection on the server before signing.
- The `/api/*` routes have no rate limiting or authentication of their own, beyond the Fystack session on the signing routes. They're intended for local use.
- The demo dispute resolver and admin are fixed addresses, and dispute flows aren't exercised in this MVP.
- Gaian's Direct Bank Transfer is production-only, so it isn't included.

---

## Getting started

### Prerequisites

- **Node.js** 20+ and npm
- **Docker** + Compose, for the self-hosted Fystack MPC backend: use the fork [swetajha3/stellar-wallet](https://github.com/swetajha3/stellar-wallet), a fork of [fystack/stellar-wallet](https://github.com/fystack/stellar-wallet) that adds the Soroban escrow signing endpoints PassPay needs
- Accounts or API keys for: a Passkey Kit relayer, Trustless Work (testnet), and the Gaian sandbox
- Two Fystack Stellar testnet wallets: one for the sender, one for the service provider/receiver. The sender needs testnet USDC.

### 1. Start the Fystack MPC backend

```bash
git clone https://github.com/swetajha3/stellar-wallet.git
cd stellar-wallet
./start.sh          # NATS + Consul + 3 MPC nodes + backend + UI on :8080
```

### 2. Configure PassPay

```bash
cd passpay-escrow
npm install
cp .env.example .env.local   # then fill in the values
```

| Variable | Where it's used |
|---|---|
| `NEXT_PUBLIC_STELLAR_RPC_URL`, `NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE`, `NEXT_PUBLIC_WALLET_WASM_HASH` | Public Stellar/Passkey Kit settings |
| `RELAYER_BASE_URL`, `RELAYER_API_KEY` | Fee-sponsored passkey wallet deployment |
| `FYSTACK_SELF_HOSTED_URL` (e.g. `http://localhost:8080`) and the other `FYSTACK_*` | MPC wallets and signing |
| `TRUSTLESS_WORK_API_URL`, `TRUSTLESS_WORK_API_KEY` | Escrow preparation and status |
| `GAIAN_API_KEY`, `GAIAN_API_SECRET`, optional `GAIAN_API_URL` | Gaian sandbox (defaults to `https://sandbox.gaian.network`) |

### 3. Run

```bash
npm run dev        # http://localhost:3000
```

Passkeys need a secure context. Use `http://localhost:3000`, not a LAN IP address.

### Checks

```bash
npx tsc --noEmit
npx eslint app components lib
```

---

## Demo walkthrough

1. **Wallet tab**
   1. Create or sign in with a passkey.
   2. Click **Log in to Fystack**, then **Load my Fystack wallets**, and choose the active wallet.
2. **Send & Escrow tab**
   1. Under **Create a new escrow**, choose the sender wallet, click **Use Demo Roles**, then **Prepare escrow deployment**.
   2. Review the 14 checks, sign, and wait for the deployment to be confirmed.
   3. Follow the **Next step** card through Fund → Mark complete (signed by the service provider) → Approve → Release, reviewing each transaction before signing.
   4. Watch the progress bar, status badges and transaction history update. Every entry links to Stellar Expert.
3. **Pay Local QR tab**
   1. Click **Use Sample VietQR**, then **Read QR**, and check the merchant preview.
   2. Enter the amount in local currency, choose the paying wallet (the escrow receiver works well), and click **Get quote**. A 120-second countdown starts.
   3. Click **Place order & review payment**, check the ✓ list, then click **Authorize & pay**.
   4. The tracker moves through Verifying → Processing → Completed.

---

## Project structure

```
app/
  page.tsx                     3-tab shell
  fystack-connect/page.tsx     Fystack login
  escrow/page.tsx              redirects to /#escrow (old standalone page retired)
  api/
    passkey/send               fee-sponsored passkey transaction submit
    fystack/*, fystack-balance Fystack wallets and testnet balances
    escrow/{validate,sign,sign-status}   Fystack MPC signing proxy
    trustless-work/*           deploy, fund, milestone-status, approve, release, diagnose, inspect
    gaian/parse-qr, quote, order, order/[id], verify   Gaian v2 (HMAC-signed)
components/
  TopBar.tsx, CopyButton.tsx
  tabs/WalletTab.tsx, tabs/EscrowTab.tsx, tabs/QrPayTab.tsx
  escrow/CreateEscrowForm.tsx, escrow/EscrowActions.tsx, escrow/EscrowStatusPanel.tsx
lib/
  escrow-status.ts    diagnose response → steps, badges, roles, history
  escrow-actions.ts   per-action rules, prechecks, transaction verification
  escrow-deploy.ts    create-form validation, payload, deployment verification
  escrow-signing.ts   shared validate → inspect → sign → wait helpers
  fystack-wallets.ts  wallet list and balances (browser)
  gaian-payments.ts   QR/quote/order/verify calls and payment verification (browser)
  gaian.ts            Gaian HMAC client (server only)
  env.ts, types.ts    env validation (server only), shared types
```

## Tech

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · `@stellar/stellar-sdk` 16 · `passkey-kit` · `@trustless-work/escrow-js` · Fystack self-hosted MPC · Gaian v2 API
