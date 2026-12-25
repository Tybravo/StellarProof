/**
 * Client for developer job metrics (#967) and job lifecycle actions (#966).
 *
 * Uses the documented backend endpoints:
 * - `GET /api/v1/developer/usage/summary`
 * - `GET /api/v1/developer/jobs`
 * - `GET /api/v1/verification/jobs/stats`
 * - `POST /api/v1/verification/jobs/:id/retry`
 * - `PATCH /api/v1/verification/jobs/:id/status`
 *
 * Pause/resume endpoints are not yet exposed by the backend state machine,
 * so callers may pass custom `onPause` / `onResume` handlers; otherwise an
 * explicit `JobOperationsError` (status 501) is surfaced instead of faking success.
 */

import type {
  ActionableJob,
  JobActionItemResult,
  JobActionType,
  JobBatchActionResult,
  JobMetricsPeriodDays,
  JobMetricsSummary,
  JobUsageSummaryPayload,
  VerificationJobState,
  VerificationJobStatsPayload,
} from "@/types/jobOperations";

export const API_BASE_URL: string =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

const BASE = API_BASE_URL.replace(/\/$/, "");
export const DEVELOPER_USAGE_SUMMARY_URL = `${BASE}/api/v1/developer/usage/summary`;
export const DEVELOPER_JOBS_LIST_URL = `${BASE}/api/v1/developer/jobs`;
export const VERIFICATION_JOBS_URL = `${BASE}/api/v1/verification/jobs`;

export const DEFAULT_CANCEL_REASON = "Cancelled by developer from dashboard";

const ACTIVE_OR_QUEUED_STATES = new Set<VerificationJobState>([
  "pending",
  "processing",
  "tee_verifying",
  "minting",
]);

const PAUSABLE_STATES = new Set<VerificationJobState>(["pending", "processing"]);
const TERMINAL_STATES = new Set<VerificationJobState>(["completed", "failed"]);

export class JobOperationsError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "JobOperationsError";
  }
}

interface ApiEnvelope<T = unknown> {
  success?: boolean;
  data?: T;
  error?: string | { message?: string };
  message?: string;
}

async function requestJson<T>(
  url: string,
  token: string,
  init: RequestInit = {},
): Promise<ApiEnvelope<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new JobOperationsError(
      "Unable to reach the StellarProof API. Check your connection and try again.",
      0,
    );
  }

  let body: ApiEnvelope<T> | undefined;
  try {
    body = (await response.json()) as ApiEnvelope<T>;
  } catch {
    body = undefined;
  }

  if (!response.ok || body?.success !== true) {
    const errorMessage =
      (typeof body?.error === "string" ? body.error : body?.error?.message) ??
      body?.message ??
      `Request failed with status ${response.status}.`;
    throw new JobOperationsError(errorMessage, response.status);
  }

  return body;
}

/* ------------------------------------------------------------------ */
/*                        Pure helpers                                */
/* ------------------------------------------------------------------ */

export function formatPeriodRange(days: JobMetricsPeriodDays): {
  from: string;
  to: string;
} {
  const now = new Date();
  const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return {
    from: from.toISOString(),
    to: now.toISOString(),
  };
}

/**
 * Computes average processing time (ms) across jobs that have an explicit
 * `durationMs` or are in a terminal state (`completed` / `failed`) with
 * valid `createdAt` and `updatedAt` timestamps.
 */
export function computeAverageProcessingTimeMs(jobs: ActionableJob[]): {
  avgMs: number | null;
  sampleCount: number;
} {
  const durations: number[] = [];

  for (const job of jobs) {
    if (
      typeof job.durationMs === "number" &&
      Number.isFinite(job.durationMs) &&
      job.durationMs >= 0
    ) {
      durations.push(job.durationMs);
      continue;
    }

    if (TERMINAL_STATES.has(job.status)) {
      const start = Date.parse(job.createdAt);
      const end = Date.parse(job.updatedAt);
      if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
        durations.push(end - start);
      }
    }
  }

  if (durations.length === 0) {
    return { avgMs: null, sampleCount: 0 };
  }

  const total = durations.reduce((sum, value) => sum + value, 0);
  return {
    avgMs: Math.round(total / durations.length),
    sampleCount: durations.length,
  };
}

export function formatDurationMs(durationMs: number | null): string {
  if (durationMs === null || !Number.isFinite(durationMs) || durationMs < 0) {
    return "—";
  }
  if (durationMs < 1000) return `${Math.round(durationMs)} ms`;

  const seconds = durationMs / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)} s`;

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60);
  if (minutes < 60) return `${minutes}m ${remainingSeconds}s`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

export function normalizeSuccessRatePercent(
  value: number,
  unit: "percent" | "ratio",
): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  const pct = unit === "ratio" ? value * 100 : value;
  return Math.min(100, Math.round(pct * 100) / 100);
}

/**
 * Returns the subset of `jobs` eligible for the requested batch action.
 */
export function getEligibleJobsForAction(
  jobs: ActionableJob[],
  action: JobActionType,
  pausedIds: ReadonlySet<string> = new Set(),
): ActionableJob[] {
  return jobs.filter((job) => {
    const isPaused = pausedIds.has(job._id);
    switch (action) {
      case "retry":
        return job.status === "failed";
      case "cancel":
        return ACTIVE_OR_QUEUED_STATES.has(job.status);
      case "pause":
        return PAUSABLE_STATES.has(job.status) && !isPaused;
      case "resume":
        return isPaused && ACTIVE_OR_QUEUED_STATES.has(job.status);
      default:
        return false;
    }
  });
}

/* ------------------------------------------------------------------ */
/*                        Metrics API calls                           */
/* ------------------------------------------------------------------ */

export async function fetchJobUsageSummary({
  token,
  from,
  to,
  signal,
}: {
  token: string;
  from: string;
  to: string;
  signal?: AbortSignal;
}): Promise<JobUsageSummaryPayload> {
  const params = new URLSearchParams({ from, to });
  const body = await requestJson<JobUsageSummaryPayload>(
    `${DEVELOPER_USAGE_SUMMARY_URL}?${params.toString()}`,
    token,
    { signal },
  );
  if (!body.data || typeof body.data !== "object") {
    throw new JobOperationsError("The server returned an invalid usage summary.", 502);
  }
  return body.data;
}

export async function fetchVerificationJobStats({
  token,
  signal,
}: {
  token: string;
  signal?: AbortSignal;
}): Promise<VerificationJobStatsPayload> {
  const body = await requestJson<VerificationJobStatsPayload>(
    `${VERIFICATION_JOBS_URL}/stats`,
    token,
    { signal },
  );
  if (!body.data || typeof body.data !== "object") {
    throw new JobOperationsError("The server returned invalid job stats.", 502);
  }
  return body.data;
}

export async function fetchDeveloperJobsForOperations({
  token,
  from,
  to,
  limit = 100,
  signal,
}: {
  token: string;
  from?: string;
  to?: string;
  limit?: number;
  signal?: AbortSignal;
}): Promise<ActionableJob[]> {
  const params = new URLSearchParams({
    page: "1",
    limit: String(Math.min(200, Math.max(1, limit))),
    sortBy: "createdAt",
    sortOrder: "desc",
  });
  if (from) params.set("createdFrom", from);
  if (to) params.set("createdTo", to);

  const body = await requestJson<ActionableJob[]>(
    `${DEVELOPER_JOBS_LIST_URL}?${params.toString()}`,
    token,
    { signal },
  );
  if (!Array.isArray(body.data)) {
    throw new JobOperationsError("The server returned an unexpected jobs payload.", 502);
  }
  return body.data;
}

/**
 * Fetches job summary metrics for the selected lookback window.
 *
 * Uses `GET /api/v1/developer/usage/summary` as the primary source and
 * enriches `avgProcessingTimeMs` from `GET /api/v1/developer/jobs` when
 * the summary payload does not include it.
 */
export async function fetchJobMetrics({
  token,
  periodDays = 30,
  signal,
}: {
  token: string;
  periodDays?: JobMetricsPeriodDays;
  signal?: AbortSignal;
}): Promise<JobMetricsSummary> {
  const { from, to } = formatPeriodRange(periodDays);

  const [summaryResult, jobsResult] = await Promise.allSettled([
    fetchJobUsageSummary({ token, from, to, signal }),
    fetchDeveloperJobsForOperations({ token, from, to, limit: 100, signal }),
  ]);

  if (summaryResult.status === "rejected") {
    throw summaryResult.reason;
  }

  const summary = summaryResult.value;
  const serverAvg =
    summary.avgProcessingTimeMs ?? summary.averageProcessingTimeMs ?? null;

  let avgProcessingTimeMs: number | null =
    typeof serverAvg === "number" && Number.isFinite(serverAvg) && serverAvg >= 0
      ? Math.round(serverAvg)
      : null;
  let processingTimeSampleCount = 0;

  if (avgProcessingTimeMs === null && jobsResult.status === "fulfilled") {
    const computed = computeAverageProcessingTimeMs(jobsResult.value);
    avgProcessingTimeMs = computed.avgMs;
    processingTimeSampleCount = computed.sampleCount;
  }

  return {
    period: summary.period ?? { from, to },
    totalJobs: summary.totalJobs ?? 0,
    successRate: normalizeSuccessRatePercent(summary.successRate ?? 0, "percent"),
    avgProcessingTimeMs,
    processingTimeSampleCount,
    failedCount: summary.statusCounts?.failed ?? 0,
    queuedCount: summary.statusCounts?.queued ?? 0,
    runningCount: summary.statusCounts?.running ?? 0,
    succeededCount: summary.statusCounts?.succeeded ?? 0,
    source: "usage-summary",
  };
}

/* ------------------------------------------------------------------ */
/*                        Action API calls                            */
/* ------------------------------------------------------------------ */

export async function retryVerificationJob(
  jobId: string,
  token: string,
  signal?: AbortSignal,
): Promise<ActionableJob> {
  const body = await requestJson<ActionableJob>(
    `${VERIFICATION_JOBS_URL}/${encodeURIComponent(jobId)}/retry`,
    token,
    { method: "POST", signal },
  );
  if (!body.data) {
    throw new JobOperationsError("The server returned no retried job payload.", 502);
  }
  return body.data;
}

export async function cancelVerificationJob(
  jobId: string,
  token: string,
  reason: string = DEFAULT_CANCEL_REASON,
  signal?: AbortSignal,
): Promise<ActionableJob> {
  const errorMessage = reason.trim() || DEFAULT_CANCEL_REASON;
  const body = await requestJson<ActionableJob>(
    `${VERIFICATION_JOBS_URL}/${encodeURIComponent(jobId)}/status`,
    token,
    {
      method: "PATCH",
      body: JSON.stringify({
        status: "failed",
        errorMessage,
      }),
      signal,
    },
  );
  if (!body.data) {
    throw new JobOperationsError("The server returned no updated job payload.", 502);
  }
  return body.data;
}

export interface ExecuteBatchJobActionOptions {
  action: JobActionType;
  jobs: ActionableJob[];
  token: string;
  cancelReason?: string;
  pausedIds?: ReadonlySet<string>;
  onPause?: (jobId: string) => Promise<void> | void;
  onResume?: (jobId: string) => Promise<void> | void;
}

/**
 * Executes a batch action across all eligible jobs in `jobs`, reporting
 * individual successes and failures without aborting on partial errors.
 */
export async function executeBatchJobAction({
  action,
  jobs,
  token,
  cancelReason,
  pausedIds,
  onPause,
  onResume,
}: ExecuteBatchJobActionOptions): Promise<JobBatchActionResult> {
  const eligible = getEligibleJobsForAction(jobs, action, pausedIds);

  const outcomes = await Promise.allSettled(
    eligible.map(async (job): Promise<JobActionItemResult> => {
      if (action === "retry") {
        const updatedJob = await retryVerificationJob(job._id, token);
        return {
          jobId: job._id,
          ok: true,
          message: `Re-queued as ${updatedJob._id}`,
          updatedJob,
        };
      }

      if (action === "cancel") {
        const updatedJob = await cancelVerificationJob(
          job._id,
          token,
          cancelReason,
        );
        return {
          jobId: job._id,
          ok: true,
          message: "Cancelled",
          updatedJob,
        };
      }

      if (action === "pause") {
        if (!onPause) {
          throw new JobOperationsError(
            "Pause endpoint is not yet enabled on this backend.",
            501,
          );
        }
        await onPause(job._id);
        return { jobId: job._id, ok: true, message: "Paused" };
      }

      if (!onResume) {
        throw new JobOperationsError(
          "Resume endpoint is not yet enabled on this backend.",
          501,
        );
      }
      await onResume(job._id);
      return { jobId: job._id, ok: true, message: "Resumed" };
    }),
  );

  const succeeded: JobActionItemResult[] = [];
  const failed: JobActionItemResult[] = [];

  outcomes.forEach((outcome, idx) => {
    const jobId = eligible[idx]._id;
    if (outcome.status === "fulfilled") {
      succeeded.push(outcome.value);
    } else {
      const message =
        outcome.reason instanceof Error
          ? outcome.reason.message
          : "Action failed.";
      failed.push({ jobId, ok: false, message });
    }
  });

  return { action, succeeded, failed };
}
