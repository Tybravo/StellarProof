/**
 * Soroban contract client.
 *
 * Initialises @stellar/stellar-sdk for the StellarProof provenance contract
 * using ENV.SOROBAN_CONTRACT_ID, ENV.STELLAR_RPC_URL and the configured
 * network passphrase. RPC calls go through FailoverRpcServer so they inherit
 * endpoint failover and timeouts.
 *
 * @module services/sorobanClient
 */

import { Contract, StrKey, xdr } from '@stellar/stellar-sdk';
import { ENV } from '@/config/env';
import {
  FailoverRpcServer,
  type RpcWrapperOptions,
} from '@/services/rpcWrapper';

export class SorobanClientConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SorobanClientConfigError';
    Object.setPrototypeOf(this, SorobanClientConfigError.prototype);
  }
}

export interface SorobanClientOptions {
  contractId?: string;
  rpcUrl?: string;
  networkPassphrase?: string;
  rpcOptions?: RpcWrapperOptions;
}

export interface SorobanClient {
  readonly contractId: string;
  readonly networkPassphrase: string;
  readonly rpcUrl: string;
  readonly server: FailoverRpcServer;
  readonly contract: Contract;
  /** Build a contract-call operation for use in a transaction. */
  buildCall(method: string, ...args: xdr.ScVal[]): xdr.Operation;
}

/**
 * Create a Soroban contract client. Throws SorobanClientConfigError with a
 * readable message when the contract id or passphrase is missing/invalid, so
 * callers can surface it in the UI instead of crashing.
 */
export function createSorobanClient(options: SorobanClientOptions = {}): SorobanClient {
  const contractId = (options.contractId ?? ENV.SOROBAN_CONTRACT_ID).trim();
  const networkPassphrase = (options.networkPassphrase ?? ENV.NETWORK_PASSPHRASE).trim();
  const rpcUrl = (options.rpcUrl ?? ENV.STELLAR_RPC_URL).trim();

  if (!contractId) {
    throw new SorobanClientConfigError(
      'Soroban contract id is not configured (NEXT_PUBLIC_VITE_SOROBAN_CONTRACT_ID).'
    );
  }
  if (!StrKey.isValidContract(contractId)) {
    throw new SorobanClientConfigError('Soroban contract id is not a valid contract address.');
  }
  if (!networkPassphrase) {
    throw new SorobanClientConfigError('Stellar network passphrase is not configured.');
  }

  const contract = new Contract(contractId);
  const server = new FailoverRpcServer(rpcUrl, options.rpcOptions);

  return {
    contractId,
    networkPassphrase,
    rpcUrl,
    server,
    contract,
    buildCall: (method, ...args) => contract.call(method, ...args),
  };
}

let sharedClient: SorobanClient | null = null;

/** Lazily-created shared client built from the environment. */
export function getSorobanClient(): SorobanClient {
  if (!sharedClient) sharedClient = createSorobanClient();
  return sharedClient;
}

/** Drop the shared client (used after configuration changes and in tests). */
export function resetSorobanClient(): void {
  sharedClient = null;
}
