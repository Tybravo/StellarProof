/**
 * Client for developer API keys (`/api/v1/developer/keys`).
 *
 * The plaintext key is returned once, by `createApiKey`; every other response
 * carries only its id, name and leading characters.
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const API_KEYS_ENDPOINT = `${API_BASE_URL.replace(/\/$/, "")}/api/v1/developer/keys`;

export interface ApiKey {
  id: string;
  name: string;
  /** Leading characters of the key; `null` for keys issued before they were recorded. */
  prefix: string | null;
  createdAt: string | null;
}

export interface CreatedApiKey {
  /** The plaintext key. It cannot be retrieved again. */
  key: string;
  details: ApiKey;
}

export class ApiKeyError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiKeyError";
  }
}

interface Envelope {
  success?: boolean;
  data?: unknown;
  key?: unknown;
  message?: string;
  error?: { message?: string } | string;
}

async function request(url: string, token: string, init: RequestInit = {}): Promise<Envelope> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiKeyError("Unable to reach the server. Check your connection and try again.", 0);
  }

  const payload = (await response.json().catch(() => null)) as Envelope | null;
  if (!response.ok || !payload?.success) {
    const error = payload?.error;
    throw new ApiKeyError(
      (typeof error === "string" ? error : error?.message) ??
        payload?.message ??
        `Request failed with status ${response.status}.`,
      response.status,
    );
  }
  return payload;
}

export async function listApiKeys(token: string, signal?: AbortSignal): Promise<ApiKey[]> {
  const { data } = await request(API_KEYS_ENDPOINT, token, { signal });
  if (!Array.isArray(data)) throw new ApiKeyError("The server sent an unexpected response.", 502);
  return data as ApiKey[];
}

export async function createApiKey(token: string, name: string): Promise<CreatedApiKey> {
  const { key, data } = await request(API_KEYS_ENDPOINT, token, {
    method: "POST",
    body: JSON.stringify({ name }),
  });
  if (typeof key !== "string" || !data) {
    throw new ApiKeyError("The server sent an unexpected response.", 502);
  }
  return { key, details: data as ApiKey };
}

export async function revokeApiKey(token: string, id: string): Promise<void> {
  await request(`${API_KEYS_ENDPOINT}/${encodeURIComponent(id)}`, token, { method: "DELETE" });
}
