/**
 * Outbound webhook limits. Read on each call, not through `config/env`, so the
 * webhook services stay usable without the full server environment.
 */

export interface WebhookLimits {
  /** Largest serialized event body sent to an integrator. */
  maxPayloadBytes: number;
  /** Active webhooks one developer may hold at a time. */
  maxActivePerDeveloper: number;
  /** Delivery attempts per registration in each one-minute window. */
  maxDeliveriesPerMinute: number;
}

/** Large enough for every event envelope with its identifiers. */
const MIN_PAYLOAD_BYTES = 1_024;

function positiveInt(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

export function webhookLimits(source: NodeJS.ProcessEnv = process.env): WebhookLimits {
  return {
    maxPayloadBytes: Math.max(
      MIN_PAYLOAD_BYTES,
      positiveInt(source.WEBHOOK_MAX_PAYLOAD_BYTES, 16 * 1024)
    ),
    maxActivePerDeveloper: positiveInt(source.WEBHOOK_MAX_ACTIVE_PER_DEVELOPER, 10),
    maxDeliveriesPerMinute: positiveInt(source.WEBHOOK_MAX_DELIVERIES_PER_MINUTE, 60),
  };
}
