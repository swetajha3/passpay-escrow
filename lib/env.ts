
// Server-only environment checks.
// Never import this file from a "use client" component.

if (typeof window !== "undefined") {
  throw new Error("lib/env.ts must only be used on the server.");
}

export class MissingEnvError extends Error {
  constructor(public readonly missing: string[]) {
    // Only variable NAMES are included, never their values.
    super(`Server configuration is missing: ${missing.join(", ")}`);
    this.name = "MissingEnvError";
  }
}

/**
 * Read required environment variables. Throws MissingEnvError listing
 * every missing or empty name, so misconfiguration is obvious.
 */
export function requireEnv<const K extends string>(
  ...names: K[]
): Record<K, string> {
  const values = {} as Record<K, string>;
  const missing: string[] = [];

  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) {
      values[name] = value;
    } else {
      missing.push(name);
    }
  }

  if (missing.length > 0) {
    throw new MissingEnvError(missing);
  }

  return values;
}

/** Stellar settings shared by several server routes. */
export function stellarEnv() {
  const env = requireEnv(
    "NEXT_PUBLIC_STELLAR_RPC_URL",
    "NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE",
  );

  return {
    rpcUrl: env.NEXT_PUBLIC_STELLAR_RPC_URL,
    networkPassphrase: env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE,
  };
}
