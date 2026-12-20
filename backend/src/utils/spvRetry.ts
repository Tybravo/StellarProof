/**
 * Timeout and retry policy for SPV gateway calls.
 *
 * Each attempt gets its own `AbortController`, whose signal stays armed until
 * the attempt settles, so the deadline covers the response body as well as the
 * headers. Only failures the caller classifies as retryable are retried, and
 * each of those is logged as a structured degraded-mode warning so that an
 * outage can be alerted on (`event: "spv_degraded"`).
 */
import logger from "./logger";

export const DEFAULT_SPV_TIMEOUT_MS = 30_000;
export const DEFAULT_SPV_MAX_RETRIES = 2;
export const DEFAULT_SPV_RETRY_DELAY_MS = 500;

export interface SpvRetryOptions {
  /** Deadline for a single attempt. */
  timeoutMs: number;
  /** Extra attempts after the first one. */
  maxRetries?: number;
  /** Delay before the first retry; doubles on each further retry. */
  retryDelayMs?: number;
  /** Identifies the content being fetched in log entries. */
  cid: string;
  isRetryable: (error: unknown) => boolean;
}

export async function withSpvRetry<T>(
  attempt: (signal: AbortSignal) => Promise<T>,
  options: SpvRetryOptions
): Promise<T> {
  const {
    timeoutMs,
    cid,
    isRetryable,
    maxRetries = DEFAULT_SPV_MAX_RETRIES,
    retryDelayMs = DEFAULT_SPV_RETRY_DELAY_MS,
  } = options;
  const maxAttempts = maxRetries + 1;

  for (let number = 1; ; number += 1) {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new Error(`SPV request timeout after ${timeoutMs}ms`)),
      timeoutMs
    );
    const startedAt = Date.now();

    try {
      return await attempt(controller.signal);
    } catch (error) {
      if (!isRetryable(error)) throw error;

      const willRetry = number < maxAttempts;
      logger.warn("SPV call degraded", {
        event: "spv_degraded",
        cid,
        attempt: number,
        maxAttempts,
        willRetry,
        timedOut: controller.signal.aborted,
        timeoutMs,
        durationMs: Date.now() - startedAt,
        reason: error instanceof Error ? error.message : String(error),
      });
      if (!willRetry) throw error;
    } finally {
      clearTimeout(timer);
    }

    await new Promise((resolve) => setTimeout(resolve, retryDelayMs * 2 ** (number - 1)));
  }
}
