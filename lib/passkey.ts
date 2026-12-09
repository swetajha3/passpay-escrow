
import { PasskeyKit } from "passkey-kit";
import { IndexedDBStorage } from "passkey-kit/storage";

export const passkeyKit = new PasskeyKit({
  rpcUrl: process.env.NEXT_PUBLIC_STELLAR_RPC_URL!,
  networkPassphrase:
    process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE!,
  walletWasmHash: process.env.NEXT_PUBLIC_WALLET_WASM_HASH!,
  storage: new IndexedDBStorage(),
});
