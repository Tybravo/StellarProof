/**
 * Read-only client for webhook delivery history
 * (`GET /api/v1/developer/webhooks/:id/deliveries`).
 */

export const API_BASE_URL: string =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const WEBHOOKS_URL = `${API_BASE_URL.replace(/\/$/, "")}/api/v1/developer/webhooks`;

export interface WebhookEndpoint {
  id: string;
  url: string;
  isActive: boolean;
}

export type DeliveryStatus = "pending" | "processing" | "delivered" | "failed" | "dead_letter";

export interface DeliveryLog {
  id: string;
  eventType: string;
  status: DeliveryStatus;
  attempts: number;
  /** HTTP status returned by the endpoint; null when none was received. */
  responseCode: number | null;
  latencyMs: number | null;
  createdAt: string;
  deliveredAt?: string | null;
  nextAttemptAt?: string | null;
}

export interface DeliveryPage {
  deliveries: DeliveryLog[];
  total: number;
}

export interface RequestOptions {
  token: string;
  signal?: AbortSignal;
}

interface ApiEnvelope {
  success?: boolean;
  data?: unknown;
  total?: number;
  error?: string;
  message?: string;
}

async function getJson(url: string, { token, signal }: RequestOptions): Promise<ApiEnvelope> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new Error("Unable to reach the StellarProof API. Check your connection and try again.");
  }

  let body: ApiEnvelope | undefined;
  try {
    body = (await response.json()) as ApiEnvelope;
  } catch {
    body = undefined;
  }

  if (!response.ok || body?.success !== true || !Array.isArray(body.data)) {
    throw new Error(body?.error ?? body?.message ?? `Request failed with status ${response.status}.`);
  }
  return body;
}

export async function listWebhookEndpoints(options: RequestOptions): Promise<WebhookEndpoint[]> {
  const body = await getJson(WEBHOOKS_URL, options);
  return body.data as WebhookEndpoint[];
}

export async function listWebhookDeliveries(
  webhookId: string,
  { limit, skip, ...options }: RequestOptions & { limit: number; skip: number },
): Promise<DeliveryPage> {
  const url = `${WEBHOOKS_URL}/${encodeURIComponent(webhookId)}/deliveries?limit=${limit}&skip=${skip}`;
  const body = await getJson(url, options);
  const deliveries = body.data as DeliveryLog[];
  return { deliveries, total: body.total ?? deliveries.length };
}
