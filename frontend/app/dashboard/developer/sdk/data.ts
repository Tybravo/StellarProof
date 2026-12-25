import { z } from "zod";

const baseUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/+$/, "");
const rateLimitData = z.object({ limit: z.unknown(), remaining: z.unknown(), resetSeconds: z.unknown() });
const rateLimitEnvelope = z.object({ data: rateLimitData });
const sdkPath = "/api/v1/developer/sdk/rate-limit";

function count(value: unknown): number | null {
  const number = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  return typeof number === "number" && Number.isSafeInteger(number) && number >= 0
    ? number
    : null;
}

export interface RateLimit {
  limit: number;
  remaining: number;
  resetSeconds: number | null;
}

export async function fetchRateLimit(
  credentials: { token: string } | { apiKey: string },
  signal: AbortSignal,
): Promise<RateLimit | null> {
  const usingKey = "apiKey" in credentials;
  let response: Response;
  try {
    response = await fetch(
      baseUrl + (usingKey ? sdkPath : "/api/v1/developer/rate-limit"),
      {
        headers: usingKey
          ? { "X-Api-Key": credentials.apiKey }
          : { Authorization: "Bearer " + credentials.token },
        cache: "no-store",
        redirect: "error",
        signal,
      },
    );
  } catch {
    throw new Error("Could not reach the StellarProof API.");
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error(usingKey ? "The API key could not be authenticated." : "Sign in again to view usage.");
  }
  if (usingKey && response.status === 429) {
    throw new Error("The API rate limit was reached. Try again after the window resets.");
  }
  if (!response.ok && response.status !== 429) throw new Error("Could not load API usage.");

  const payload = response.ok
    ? rateLimitEnvelope.parse(await response.json()).data
    : {
        limit: response.headers.get("RateLimit-Limit"),
        remaining: response.headers.get("RateLimit-Remaining"),
        resetSeconds: response.headers.get("RateLimit-Reset"),
      };
  const limit = count(payload.limit);
  const remaining = count(payload.remaining);
  if (limit === null || limit === 0 || remaining === null || remaining > limit) return null;
  return { limit, remaining, resetSeconds: count(payload.resetSeconds) };
}

export const releaseSchema = z.object({
  version: z.string(),
  title: z.string(),
  notes: z.string(),
  publishedAt: z.iso.datetime({ offset: true }),
});

export type Release = z.infer<typeof releaseSchema>;

export async function fetchChangelog(signal: AbortSignal): Promise<Release[]> {
  const response = await fetch("/api/sdk/changelog", { signal });
  if (!response.ok) throw new Error("Could not load the SDK changelog.");
  return z.object({ releases: z.array(releaseSchema) }).parse(await response.json()).releases;
}
