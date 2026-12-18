/**
 * Typed, lazily-read access to the Stellar/Soroban environment configuration.
 *
 * Values are read on access (not at import time) so tests and runtime
 * configuration changes are respected. Only NEXT_PUBLIC_* variables are used,
 * so nothing secret is exposed here.
 */
const TESTNET_PASSPHRASE = "Test SDF Network ; September 2015";
const DEFAULT_RPC_URL = "https://soroban-testnet.stellar.org";

function read(name: string): string | undefined {
  if (typeof process === "undefined") return undefined;
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

export const ENV = {
  /** Soroban RPC endpoint (NEXT_PUBLIC_VITE_SOROBAN_RPC_URL). */
  get STELLAR_RPC_URL(): string {
    return read("NEXT_PUBLIC_VITE_SOROBAN_RPC_URL") ?? DEFAULT_RPC_URL;
  },
  /** Deployed provenance contract id (NEXT_PUBLIC_VITE_SOROBAN_CONTRACT_ID). */
  get SOROBAN_CONTRACT_ID(): string {
    return read("NEXT_PUBLIC_VITE_SOROBAN_CONTRACT_ID") ?? "";
  },
  /** Network passphrase (NEXT_PUBLIC_VITE_NETWORK_PASSPHRASE), default testnet. */
  get NETWORK_PASSPHRASE(): string {
    return read("NEXT_PUBLIC_VITE_NETWORK_PASSPHRASE") ?? TESTNET_PASSPHRASE;
  },
} as const;
