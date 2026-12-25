/**
 * Developer webhook registrations (`/api/v1/developer/webhooks`).
 */

export const API_BASE_URL: string =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const WEBHOOKS_ENDPOINT = `${API_BASE_URL.replace(/\/$/, "")}/api/v1/developer/webhooks`;

/** Mirrors `VerificationWebhookEvent` in the backend. */
export const WEBHOOK_EVENTS = [
  { value: "job.created", label: "Verification job created" },
  { value: "verification.completed", label: "Verification completed" },
  { value: "verification.failed", label: "Verification failed" },
  { value: "certificate.minted", label: "Certificate minted" },
  { value: "kms.key_rotated", label: "KMS key rotated" },
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number]["value"];

export interface Webhook {
  id: string;
  url: string;
  events: string[];
  isActive: boolean;
}

export interface CreatedWebhook {
  webhook: Webhook;
  /** HMAC signing secret. The API returns it only in this response. */
  secret: string;
}

export interface WebhookTestResult {
  webhookId: string;
  targetUrl: string;
  event: WebhookEvent;
  statusCode: number;
  ok: boolean;
  durationMs: number;
  responseBody: unknown;
  sentAt: string;
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface WebhookRequestOptions {
  token: string | null;
  signal?: AbortSignal;
}

async function request<T>(
  { token, signal }: WebhookRequestOptions,
  body?: unknown,
  endpoint: string = WEBHOOKS_ENDPOINT,
): Promise<T> {
  if (!token) throw new Error("Your session has expired. Please sign in again.");

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new Error("Unable to reach the StellarProof API. Check your connection and try again.");
  }

  let envelope: ApiEnvelope<T> | undefined;
  try {
    envelope = (await response.json()) as ApiEnvelope<T>;
  } catch {
    envelope = undefined;
  }

  if (!response.ok || envelope?.success !== true || envelope.data === undefined) {
    throw new Error(
      envelope?.error ?? envelope?.message ?? `Request failed with status ${response.status}.`,
    );
  }
  return envelope.data;
}

export async function listWebhooks(options: WebhookRequestOptions): Promise<Webhook[]> {
  const data = await request<Webhook[]>(options);
  if (!Array.isArray(data)) throw new Error("Unexpected response shape from the webhooks API.");
  return data;
}

export async function createWebhook(
  input: { url: string; events: WebhookEvent[] },
  options: WebhookRequestOptions,
): Promise<CreatedWebhook> {
  const data = await request<Webhook & { secret?: string }>(options, input);
  const { secret, ...webhook } = data;
  if (!webhook.id || !secret) {
    throw new Error("Unexpected response shape from the webhooks API.");
  }
  return { webhook, secret };
}

export async function sendTestWebhook(
  webhookId: string,
  event: WebhookEvent,
  options: WebhookRequestOptions,
): Promise<WebhookTestResult> {
  if (!webhookId.trim()) {
    throw new Error("Webhook ID is required.");
  }
  const endpoint = `${WEBHOOKS_ENDPOINT}/${encodeURIComponent(webhookId.trim())}/test`;
  const data = await request<WebhookTestResult>(options, { event }, endpoint);
  if (typeof data.statusCode !== "number") {
    throw new Error("Unexpected response shape from the webhook test API.");
  }
  return data;
}
