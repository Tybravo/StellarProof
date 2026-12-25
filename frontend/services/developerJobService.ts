/**
 * Client for Developer Job Management endpoints
 * (`GET /api/v1/developer/jobs` and `GET /api/v1/developer/jobs/:id`).
 */

import type {
  DeveloperJobDetail,
  ListDeveloperJobsParams,
  ListDeveloperJobsResponse,
} from "@/types/jobs";

const API_BASE_URL: string =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

const JOBS_URL = `${API_BASE_URL.replace(/\/$/, "")}/api/v1/developer/jobs`;

export interface JobRequestOptions {
  token: string;
  signal?: AbortSignal;
}

interface RawEnvelope<T> {
  success?: boolean;
  data?: T;
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  error?: string;
  message?: string;
}

async function fetchJobApi<T>(url: string, { token, signal }: JobRequestOptions): Promise<RawEnvelope<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new Error("Unable to reach the StellarProof API. Check your connection and try again.");
  }

  let body: RawEnvelope<T> | undefined;
  try {
    body = (await response.json()) as RawEnvelope<T>;
  } catch {
    body = undefined;
  }

  if (!response.ok || body?.success !== true) {
    throw new Error(body?.error ?? body?.message ?? `Request failed with status ${response.status}.`);
  }

  return body;
}

export async function listDeveloperJobs(
  options: JobRequestOptions & ListDeveloperJobsParams,
): Promise<ListDeveloperJobsResponse> {
  const params = new URLSearchParams();
  if (options.page !== undefined) params.set("page", String(options.page));
  if (options.limit !== undefined) params.set("limit", String(options.limit));
  if (options.status) params.set("status", options.status);
  if (options.sortBy) params.set("sortBy", options.sortBy);
  if (options.sortOrder) params.set("sortOrder", options.sortOrder);

  const query = params.toString();
  const url = query ? `${JOBS_URL}?${query}` : JOBS_URL;
  const body = await fetchJobApi<ListDeveloperJobsResponse["data"]>(url, options);

  const items = Array.isArray(body.data) ? body.data : [];
  return {
    success: true,
    data: items,
    total: body.total ?? items.length,
    page: body.page ?? options.page ?? 1,
    limit: body.limit ?? options.limit ?? 20,
    totalPages: body.totalPages ?? 1,
  };
}

export async function getDeveloperJobById(
  jobId: string,
  options: JobRequestOptions,
): Promise<DeveloperJobDetail> {
  const url = `${JOBS_URL}/${encodeURIComponent(jobId)}`;
  const body = await fetchJobApi<DeveloperJobDetail>(url, options);
  if (!body.data) {
    throw new Error("Job details were not returned by the API.");
  }
  return body.data;
}
