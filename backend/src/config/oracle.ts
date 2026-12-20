/**
 * Oracle worker configuration, resolved from `env` and validated once at
 * worker startup. Kept separate from `env.ts` so the API server does not
 * require oracle credentials to boot.
 */
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { StatusCodes } from "http-status-codes";
import { env } from "./env";
import { AppError } from "../errors/AppError";
import { TX_TIMEOUT_SECONDS } from "../utils/transactionBuilder";
import { DEFAULT_SPV_MAX_RETRIES, DEFAULT_SPV_RETRY_DELAY_MS } from "../utils/spvRetry";
import logger from "../utils/logger";

export interface OracleConfig {
  /** Signs mint transactions and attestations. Never log this object. */
  keypair: Keypair;
  provenanceContractId: string;
  codeMeasurementHash: string;
}

export interface VerificationWorkerConfig {
  pollIntervalMs: number;
  batchSize: number;
  maxAttempts: number;
  retryBaseMs: number;
  leaseMs: number;
  /** Requests processed concurrently by one worker process. */
  concurrency: number;
  heartbeatIntervalMs: number;
}

type OracleEnv = Pick<
  typeof env,
  "STELLAR_ORACLE_SECRET_KEY" | "STELLAR_PROVENANCE_CONTRACT_ID" | "ORACLE_CODE_MEASUREMENT_HASH"
>;

type WorkerEnv = Pick<
  typeof env,
  | "VERIFICATION_WORKER_POLL_INTERVAL_MS"
  | "VERIFICATION_WORKER_BATCH_SIZE"
  | "VERIFICATION_WORKER_MAX_ATTEMPTS"
  | "VERIFICATION_WORKER_RETRY_BASE_MS"
  | "VERIFICATION_WORKER_LEASE_MS"
  | "VERIFICATION_WORKER_CONCURRENCY"
  | "VERIFICATION_WORKER_HEARTBEAT_INTERVAL_MS"
  | "STELLAR_TX_CONFIRMATION_TIMEOUT_MS"
  | "SPV_FETCH_TIMEOUT_MS"
> &
  Partial<Pick<typeof env, "SPV_FETCH_MAX_RETRIES">>;

function configError(message: string): AppError {
  return new AppError(message, StatusCodes.INTERNAL_SERVER_ERROR, "ORACLE_CONFIG_INVALID");
}

export function loadOracleConfig(source: OracleEnv = env): OracleConfig {
  if (!StrKey.isValidEd25519SecretSeed(source.STELLAR_ORACLE_SECRET_KEY)) {
    // The value itself is deliberately never included in the message.
    throw configError("STELLAR_ORACLE_SECRET_KEY must be set to a valid Stellar secret seed (S...)");
  }
  if (!StrKey.isValidContract(source.STELLAR_PROVENANCE_CONTRACT_ID)) {
    throw configError("STELLAR_PROVENANCE_CONTRACT_ID must be set to a valid contract address (C...)");
  }
  if (!/^[0-9a-fA-F]{64}$/.test(source.ORACLE_CODE_MEASUREMENT_HASH)) {
    throw configError("ORACLE_CODE_MEASUREMENT_HASH must be a 64-character SHA-256 hex digest");
  }

  return {
    keypair: Keypair.fromSecret(source.STELLAR_ORACLE_SECRET_KEY),
    provenanceContractId: source.STELLAR_PROVENANCE_CONTRACT_ID,
    codeMeasurementHash: source.ORACLE_CODE_MEASUREMENT_HASH.toLowerCase(),
  };
}

export function loadVerificationWorkerConfig(source: WorkerEnv = env): VerificationWorkerConfig {
  const txValidityMs = TX_TIMEOUT_SECONDS * 1000;
  if (source.STELLAR_TX_CONFIRMATION_TIMEOUT_MS <= txValidityMs) {
    throw configError(
      `STELLAR_TX_CONFIRMATION_TIMEOUT_MS must exceed the ${txValidityMs}ms transaction validity window`
    );
  }

  // A lease must outlive one full processing pass (two gateway fetches plus,
  // on recovery, two finality waits) or a healthy worker's event could be reclaimed.
  const minLeaseMs =
    2 * source.STELLAR_TX_CONFIRMATION_TIMEOUT_MS + 2 * source.SPV_FETCH_TIMEOUT_MS;
  if (source.VERIFICATION_WORKER_LEASE_MS <= minLeaseMs) {
    throw configError(
      `VERIFICATION_WORKER_LEASE_MS must exceed ${minLeaseMs}ms (2 × confirmation timeout + 2 × fetch timeout)`
    );
  }

  // Each fetch may also use every retry plus the backoff between them. Extend a
  // lease that does not cover that, so existing settings keep starting.
  const retries = source.SPV_FETCH_MAX_RETRIES ?? DEFAULT_SPV_MAX_RETRIES;
  const fetchBudgetMs =
    (retries + 1) * source.SPV_FETCH_TIMEOUT_MS + DEFAULT_SPV_RETRY_DELAY_MS * (2 ** retries - 1);
  const retryLeaseMs = 2 * source.STELLAR_TX_CONFIRMATION_TIMEOUT_MS + 2 * fetchBudgetMs;
  let leaseMs = source.VERIFICATION_WORKER_LEASE_MS;
  if (leaseMs <= retryLeaseMs) {
    leaseMs = retryLeaseMs + 1_000;
    logger.warn("VERIFICATION_WORKER_LEASE_MS extended to cover SPV fetch retries", {
      configuredMs: source.VERIFICATION_WORKER_LEASE_MS,
      leaseMs,
    });
  }

  return {
    pollIntervalMs: source.VERIFICATION_WORKER_POLL_INTERVAL_MS,
    batchSize: source.VERIFICATION_WORKER_BATCH_SIZE,
    maxAttempts: source.VERIFICATION_WORKER_MAX_ATTEMPTS,
    retryBaseMs: source.VERIFICATION_WORKER_RETRY_BASE_MS,
    leaseMs,
    concurrency: source.VERIFICATION_WORKER_CONCURRENCY,
    heartbeatIntervalMs: source.VERIFICATION_WORKER_HEARTBEAT_INTERVAL_MS,
  };
}
