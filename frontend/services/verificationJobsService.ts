/**
 * Client for API verification jobs (`GET /api/v1/verification/jobs`,
 * `GET /api/v1/verification/jobs/stats`, `POST /api/v1/verification/jobs/:id/retry`).
 */

export const API_BASE_URL: string =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const VERIFICATION_JOBS_URL = `${API_BASE_URL.replace(/\/$/, "")}/api/v1/verification/jobs`;

export type VerificationJobStatus =
  | "pending"
  | "processing"
  | "tee_verifying"
  | "minting"
  | "completed"
  | "failed";

export interface VerificationTimelineEntry {
  stage: VerificationJobStatus;
  at: string;
  actor: "worker" | "oracle" | "user";
  txHash?: string;
}

export interface VerificationJob {
  _id?: string;
  id?: string;
  manifestId?: string;
  assetId?: string;
  ownerPublicKey: string;
  contentHash: string;
  manifestHash?: string;
  requestId?: string;
  status: VerificationJobStatus;
  timeline?: VerificationTimelineEntry[];
  teeAttestationHash?: string;
  teeSignature?: string;
  codeMeasurementHash?: string;
  stellarTransactionHash?: string;
  attestationTransactionHash?: string;
  certificateId?: string;
  errorMessage?: string;
  createdAt?: string;
  updatedAt?: string;
  /** Optional enriched metadata from bulk upload or asset records. */
  filename?: string;
  fileName?: string;
  thumbnailUrl?: string;
  mimeType?: string;
  mediaCid?: string;
  manifestCid?: string;
  progress?: number;
  durationMs?: number;
  errorCount?: number;
}

export interface JobStatusCounts {
  pending: number;
  processing: number;
  tee_verifying: number;
  minting: number;
  completed: number;
  failed: number;
}

export interface JobStats {
  counts: JobStatusCounts;
  total: number;
  successRate: number;
}

export interface ListVerificationJobsParams {
  status?: VerificationJobStatus;
  dateFrom?: string;
  dateTo?: string;
  contentHash?: string;
  limit: number;
  skip: number;
}

export interface VerificationJobsPage {
  jobs: VerificationJob[];
  total: number;
  limit: number;
  skip: number;
}

export interface RequestOptions {
  token: string;
  signal?: AbortSignal;
}

interface ApiEnvelope<T = unknown> {
  success?: boolean;
  data?: T;
  total?: number;
  limit?: number;
  skip?: number;
  error?: string;
  message?: string;
}

const DEFAULT_PROGRESS_BY_STATUS: Record<VerificationJobStatus, number> = {
  pending: 10,
  processing: 35,
  tee_verifying: 65,
  minting: 85,
  completed: 100,
  failed: 0,
};

async function requestJson<T>(
  url: string,
  { token, signal, method = "GET" }: RequestOptions & { method?: "GET" | "POST" },
): Promise<ApiEnvelope<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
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

  let body: ApiEnvelope<T> | undefined;
  try {
    body = (await response.json()) as ApiEnvelope<T>;
  } catch {
    body = undefined;
  }

  if (!response.ok || body?.success !== true) {
    throw new Error(body?.error ?? body?.message ?? `Request failed with status ${response.status}.`);
  }

  return body;
}

export async function listVerificationJobs(
  params: ListVerificationJobsParams,
  options: RequestOptions,
): Promise<VerificationJobsPage> {
  const search = new URLSearchParams({
    limit: String(params.limit),
    skip: String(params.skip),
  });
  if (params.status) search.set("status", params.status);
  if (params.dateFrom) search.set("dateFrom", params.dateFrom);
  if (params.dateTo) search.set("dateTo", params.dateTo);
  if (params.contentHash) search.set("contentHash", params.contentHash);

  const body = await requestJson<VerificationJob[]>(
    `${VERIFICATION_JOBS_URL}?${search.toString()}`,
    options,
  );
  const jobs = Array.isArray(body.data) ? body.data : [];

  return {
    jobs,
    total: body.total ?? jobs.length,
    limit: body.limit ?? params.limit,
    skip: body.skip ?? params.skip,
  };
}

export async function getVerificationJobStats(options: RequestOptions): Promise<JobStats> {
  const body = await requestJson<JobStats>(`${VERIFICATION_JOBS_URL}/stats`, options);
  if (!body.data) {
    throw new Error("Job statistics response was empty.");
  }
  return body.data;
}

export async function retryVerificationJob(
  jobId: string,
  options: RequestOptions,
): Promise<VerificationJob> {
  const body = await requestJson<VerificationJob>(
    `${VERIFICATION_JOBS_URL}/${encodeURIComponent(jobId)}/retry`,
    { ...options, method: "POST" },
  );
  if (!body.data) {
    throw new Error("Retry response did not include updated job data.");
  }
  return body.data;
}

/** Returns the canonical identifier for a verification job. */
export function getJobId(job: VerificationJob): string {
  return job._id ?? job.id ?? job.requestId ?? "—";
}

/** Returns a human-friendly filename, falling back to a short content-hash label. */
export function getJobFilename(job: VerificationJob): string {
  const explicit = job.filename ?? job.fileName;
  if (explicit && explicit.trim().length > 0) return explicit.trim();
  if (job.contentHash) return `asset-${job.contentHash.slice(0, 8)}`;
  return "Untitled file";
}

/** Returns a 0-100 progress percentage, derived from status when not explicitly provided. */
export function getJobProgress(job: VerificationJob): number {
  if (typeof job.progress === "number" && Number.isFinite(job.progress)) {
    return Math.min(100, Math.max(0, Math.round(job.progress)));
  }
  if (job.status === "failed" && job.timeline && job.timeline.length > 0) {
    // Reflect how far the job progressed before failing without implying completion.
    return Math.min(90, Math.max(15, job.timeline.length * 20));
  }
  return DEFAULT_PROGRESS_BY_STATUS[job.status] ?? 0;
}

/** Returns the job duration in milliseconds, or null when not yet computable. */
export function getJobDurationMs(job: VerificationJob): number | null {
  if (typeof job.durationMs === "number" && Number.isFinite(job.durationMs) && job.durationMs >= 0) {
    return job.durationMs;
  }
  if (!job.createdAt || !job.updatedAt) return null;
  const start = Date.parse(job.createdAt);
  const end = Date.parse(job.updatedAt);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return end - start;
}

/** Formats a duration in milliseconds for compact table display. */
export function formatDuration(durationMs: number | null): string {
  if (durationMs === null) return "—";
  if (durationMs < 1000) return `${Math.round(durationMs)} ms`;
  const totalSeconds = Math.round(durationMs / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
}

/** Returns the error count for a job. */
export function getJobErrorCount(job: VerificationJob): number {
  if (typeof job.errorCount === "number" && Number.isFinite(job.errorCount) && job.errorCount >= 0) {
    return job.errorCount;
  }
  return job.status === "failed" || Boolean(job.errorMessage) ? 1 : 0;
}

/** Shortens long hashes and CIDs for compact display while preserving prefix/suffix. */
export function shortenIdentifier(value?: string | null, head = 8, tail = 4): string {
  if (!value) return "—";
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}
