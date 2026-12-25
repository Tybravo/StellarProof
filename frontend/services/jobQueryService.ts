/**
 * Read-only API client for querying developer verification jobs
 * (`GET /api/v1/developer/jobs`).
 */

import type {
  DeveloperJob,
  DeveloperJobsPage,
  DeveloperJobsPagination,
  JobFilterState,
  JobSortState,
} from "@/types/developerJob";
import { buildDeveloperJobsQueryParams } from "@/utils/jobFilters";

export const API_BASE_URL: string =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const DEVELOPER_JOBS_URL = `${API_BASE_URL.replace(/\/$/, "")}/api/v1/developer/jobs`;

export class JobQueryError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "JobQueryError";
  }
}

export interface ListDeveloperJobsOptions {
  token: string;
  filters: JobFilterState;
  sort: JobSortState;
  pagination?: Partial<DeveloperJobsPagination>;
  signal?: AbortSignal;
}

interface ApiEnvelope {
  success?: boolean;
  data?: unknown;
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  error?: string | { message?: string };
  message?: string;
}

export async function listDeveloperJobs({
  token,
  filters,
  sort,
  pagination = { page: 1, limit: 100 },
  signal,
}: ListDeveloperJobsOptions): Promise<DeveloperJobsPage> {
  const params = buildDeveloperJobsQueryParams(filters, sort, pagination);
  const query = params.toString();
  const url = query ? `${DEVELOPER_JOBS_URL}?${query}` : DEVELOPER_JOBS_URL;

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
    throw new JobQueryError(
      "Unable to reach the StellarProof API. Check your connection and try again.",
      0,
    );
  }

  let body: ApiEnvelope | undefined;
  try {
    body = (await response.json()) as ApiEnvelope;
  } catch {
    body = undefined;
  }

  if (!response.ok || body?.success !== true || !Array.isArray(body.data)) {
    const errorMessage =
      (typeof body?.error === "string" ? body.error : body?.error?.message) ??
      body?.message ??
      `Request failed with status ${response.status}.`;
    throw new JobQueryError(errorMessage, response.status);
  }

  const items = body.data as DeveloperJob[];
  const page = typeof body.page === "number" ? body.page : (pagination.page ?? 1);
  const limit = typeof body.limit === "number" ? body.limit : (pagination.limit ?? items.length);
  const total = typeof body.total === "number" ? body.total : items.length;
  const totalPages =
    typeof body.totalPages === "number"
      ? body.totalPages
      : Math.max(1, Math.ceil(total / Math.max(1, limit)));

  return { items, total, page, limit, totalPages };
}
