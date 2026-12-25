/**
 * Verification job management (`/api/v1/verification/jobs`).
 *
 * Every request is scoped by the API to the signed-in owner.
 */

export const API_BASE_URL: string =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const JOBS_ENDPOINT = `${API_BASE_URL.replace(/\/$/, "")}/api/v1/verification/jobs`;

/** Largest page the API accepts. */
export const MAX_JOBS_PAGE_SIZE = 100;

/** Stored as the job's error message, so a cancelled job can be told from a failed one. */
export const CANCELLED_MESSAGE = "Cancelled by user";

/** Mirrors `VerificationStatus` in the backend. */
export type JobStatus =
  | "pending"
  | "processing"
  | "tee_verifying"
  | "minting"
  | "completed"
  | "failed";

export interface JobTimelineEntry {
  stage: JobStatus;
  at: string;
  actor: "worker" | "oracle" | "user";
  txHash?: string;
}

export interface Job {
  _id: string;
  ownerPublicKey: string;
  contentHash: string;
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
  manifestId?: string;
  assetId?: string;
  manifestHash?: string;
  requestId?: string;
  timeline?: JobTimelineEntry[];
  stellarTransactionHash?: string;
  certificateId?: string;
  errorMessage?: string;
}

export interface JobFilters {
  status?: JobStatus;
  /** ISO 8601 date or date-time. */
  dateFrom?: string;
  /** ISO 8601 date or date-time. */
  dateTo?: string;
  /** Full SHA-256 digest or a hex prefix of it. */
  contentHash?: string;
}

export interface FetchJobsParams extends JobFilters {
  limit?: number;
  skip?: number;
}

export interface JobsPage {
  jobs: Job[];
  total: number;
  limit: number;
  skip: number;
}

export type JobExportFormat = "csv" | "json";

export interface JobExport {
  filename: string;
  mimeType: string;
  content: string;
  count: number;
}

export interface JobRequestOptions {
  token: string | null;
  signal?: AbortSignal;
}

/** An error answer from the API. `status` separates, for example, a 409 from a 401. */
export class JobApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "JobApiError";
  }
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  total?: number;
  limit?: number;
  skip?: number;
  error?: string;
  message?: string;
}

async function request<T>(
  url: string,
  { token, signal }: JobRequestOptions,
  init: { method?: "GET" | "POST" | "PATCH"; body?: unknown } = {},
): Promise<ApiEnvelope<T> & { data: T }> {
  if (!token) throw new Error("Your session has expired. Please sign in again.");

  const { method = "GET", body } = init;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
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

  if (!response.ok || envelope?.success !== true) {
    throw new JobApiError(
      envelope?.error ?? envelope?.message ?? `Request failed with status ${response.status}.`,
      response.status,
    );
  }
  if (envelope.data === undefined || envelope.data === null) {
    throw new Error("Unexpected response shape from the jobs API.");
  }
  return { ...envelope, data: envelope.data };
}

function jobUrl(id: string, action: string): string {
  if (!id) throw new Error("Job ID is required.");
  return `${JOBS_ENDPOINT}/${encodeURIComponent(id)}/${action}`;
}

/** Fetches one page of the signed-in owner's jobs, newest first. */
export async function fetchJobs(
  params: FetchJobsParams,
  options: JobRequestOptions,
): Promise<JobsPage> {
  const { limit = 20, skip = 0, status, dateFrom, dateTo, contentHash } = params;
  const query = new URLSearchParams({ limit: String(limit), skip: String(skip) });
  if (status) query.set("status", status);
  if (dateFrom) query.set("dateFrom", dateFrom);
  if (dateTo) query.set("dateTo", dateTo);
  if (contentHash) query.set("contentHash", contentHash);

  const envelope = await request<Job[]>(`${JOBS_ENDPOINT}?${query}`, options);
  if (!Array.isArray(envelope.data) || typeof envelope.total !== "number") {
    throw new Error("Unexpected response shape from the jobs API.");
  }
  return {
    jobs: envelope.data,
    total: envelope.total,
    limit: envelope.limit ?? limit,
    skip: envelope.skip ?? skip,
  };
}

/**
 * Resubmits a failed job. The API leaves the failed job as it is and returns
 * the new pending job, which has its own id.
 */
export async function retryJob(id: string, options: JobRequestOptions): Promise<Job> {
  const { data } = await request<Job>(jobUrl(id, "retry"), options, { method: "POST" });
  return data;
}

/**
 * Whether a job can still be cancelled. Once it is minting, the certificate
 * transaction may already be on the network, so cancelling could not undo it.
 */
export function canCancelJob(job: Pick<Job, "status">): boolean {
  return ["pending", "processing", "tee_verifying"].includes(job.status);
}

/**
 * Cancels an unfinished job. The API has no separate cancelled status, so the
 * job is moved to `failed` with `CANCELLED_MESSAGE` as its error message.
 */
export async function cancelJob(
  job: Pick<Job, "_id" | "status">,
  options: JobRequestOptions,
): Promise<Job> {
  if (!canCancelJob(job)) {
    throw new Error("This job can no longer be cancelled.");
  }
  const { data } = await request<Job>(jobUrl(job._id, "status"), options, {
    method: "PATCH",
    body: { status: "failed", errorMessage: CANCELLED_MESSAGE },
  });
  return data;
}

const EXPORT_COLUMNS = [
  "_id",
  "status",
  "contentHash",
  "createdAt",
  "updatedAt",
  "certificateId",
  "stellarTransactionHash",
  "errorMessage",
] as const satisfies readonly (keyof Job)[];

function csvCell(value: string | undefined): string {
  let text = value ?? "";
  // Spreadsheets run cells that start with these characters as formulas.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(jobs: Job[]): string {
  const rows = jobs.map((job) => EXPORT_COLUMNS.map((column) => csvCell(job[column])).join(","));
  return [EXPORT_COLUMNS.join(","), ...rows].join("\r\n");
}

/** Collects every job that matches the filters, not only the page on screen, as a CSV or JSON file. */
export async function exportJobs(
  format: JobExportFormat,
  filters: JobFilters,
  options: JobRequestOptions,
): Promise<JobExport> {
  // Keyed by id: a job created during the export shifts later pages and repeats a row.
  const byId = new Map<string, Job>();
  let skip = 0;
  let total = 0;
  do {
    const page = await fetchJobs({ ...filters, limit: MAX_JOBS_PAGE_SIZE, skip }, options);
    if (page.jobs.length === 0) break;
    for (const job of page.jobs) byId.set(job._id, job);
    skip += page.jobs.length;
    total = page.total;
  } while (skip < total);

  const jobs = [...byId.values()];
  const isCsv = format === "csv";
  return {
    filename: `verification-jobs-${new Date().toISOString().slice(0, 10)}.${format}`,
    mimeType: isCsv ? "text/csv;charset=utf-8" : "application/json",
    content: isCsv ? toCsv(jobs) : JSON.stringify(jobs, null, 2),
    count: jobs.length,
  };
}
