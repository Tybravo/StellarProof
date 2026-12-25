/**
 * Developer Job Management service (`/api/v1/developer/jobs`).
 */

export const API_BASE_URL: string =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const DEVELOPER_JOBS_ENDPOINT = `${API_BASE_URL.replace(/\/$/, "")}/api/v1/developer/jobs`;

export const JOB_STATUSES = [
  "all",
  "pending",
  "processing",
  "tee_verifying",
  "minting",
  "completed",
  "failed",
] as const;

export type JobStatusFilter = (typeof JOB_STATUSES)[number];
export type JobStatus = Exclude<JobStatusFilter, "all">;
export type JobSortField = "createdAt" | "status" | "updatedAt";
export type JobSortOrder = "asc" | "desc";

export interface JobFilters {
  status: JobStatusFilter;
  jobType: string;
  appId: string;
  createdFrom: string;
  createdTo: string;
  sortBy: JobSortField;
  sortOrder: JobSortOrder;
  page: number;
  limit: number;
}

export const DEFAULT_JOB_FILTERS: JobFilters = {
  status: "all",
  jobType: "",
  appId: "",
  createdFrom: "",
  createdTo: "",
  sortBy: "createdAt",
  sortOrder: "desc",
  page: 1,
  limit: 20,
};

export interface DeveloperJob {
  _id: string;
  ownerPublicKey: string;
  contentHash: string;
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
  certificateId?: string;
  errorMessage?: string;
  jobType?: string;
  appId?: string;
}

export interface ListJobsResult {
  data: DeveloperJob[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface ListJobsEnvelope {
  success?: boolean;
  data?: DeveloperJob[];
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  error?: string;
  message?: string;
}

interface GetJobEnvelope {
  success?: boolean;
  data?: DeveloperJob;
  error?: string;
  message?: string;
}

export interface JobServiceOptions {
  token: string | null;
  signal?: AbortSignal;
}

function buildJobsQueryString(filters: Partial<JobFilters>): string {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== "all") params.set("status", filters.status);
  if (filters.jobType?.trim()) params.set("jobType", filters.jobType.trim());
  if (filters.appId?.trim()) params.set("appId", filters.appId.trim());
  if (filters.createdFrom) params.set("createdFrom", filters.createdFrom);
  if (filters.createdTo) params.set("createdTo", filters.createdTo);
  if (filters.sortBy) params.set("sortBy", filters.sortBy);
  if (filters.sortOrder) params.set("sortOrder", filters.sortOrder);
  if (filters.page && filters.page > 0) params.set("page", String(filters.page));
  if (filters.limit && filters.limit > 0) params.set("limit", String(filters.limit));
  return params.toString();
}

async function fetchJson<T>(url: string, { token, signal }: JobServiceOptions): Promise<T> {
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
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

  let body: (T & { success?: boolean; error?: string; message?: string }) | undefined;
  try {
    body = (await response.json()) as T & {
      success?: boolean;
      error?: string;
      message?: string;
    };
  } catch {
    body = undefined;
  }

  if (!response.ok || body?.success !== true) {
    throw new Error(
      body?.error ?? body?.message ?? `Request failed with status ${response.status}.`,
    );
  }

  return body;
}

export async function listDeveloperJobs(
  filters: Partial<JobFilters>,
  options: JobServiceOptions,
): Promise<ListJobsResult> {
  const qs = buildJobsQueryString(filters);
  const url = qs ? `${DEVELOPER_JOBS_ENDPOINT}?${qs}` : DEVELOPER_JOBS_ENDPOINT;
  const envelope = await fetchJson<ListJobsEnvelope>(url, options);

  if (!Array.isArray(envelope.data)) {
    throw new Error("Unexpected response shape from the jobs API.");
  }

  return {
    data: envelope.data,
    total: typeof envelope.total === "number" ? envelope.total : envelope.data.length,
    page: typeof envelope.page === "number" ? envelope.page : (filters.page ?? 1),
    limit: typeof envelope.limit === "number" ? envelope.limit : (filters.limit ?? 20),
    totalPages: typeof envelope.totalPages === "number" ? envelope.totalPages : 1,
  };
}

export async function getDeveloperJobById(
  id: string,
  options: JobServiceOptions,
): Promise<DeveloperJob> {
  if (!id.trim()) {
    throw new Error("Job ID is required.");
  }
  const url = `${DEVELOPER_JOBS_ENDPOINT}/${encodeURIComponent(id.trim())}`;
  const envelope = await fetchJson<GetJobEnvelope>(url, options);

  if (!envelope.data || !envelope.data._id) {
    throw new Error("Unexpected response shape from the jobs API.");
  }

  return envelope.data;
}
