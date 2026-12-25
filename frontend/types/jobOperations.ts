/**
 * Typed models for developer job batch actions (#966) and job metrics
 * summary cards (#967).
 *
 * Aligns with:
 * - `GET /api/v1/developer/usage/summary`
 * - `GET /api/v1/developer/jobs`
 * - `GET /api/v1/verification/jobs/stats`
 * - `POST /api/v1/verification/jobs/:id/retry`
 * - `PATCH /api/v1/verification/jobs/:id/status`
 */

export type VerificationJobState =
  | "pending"
  | "processing"
  | "tee_verifying"
  | "minting"
  | "completed"
  | "failed";

export type JobActionType = "retry" | "cancel" | "pause" | "resume";

export type JobMetricsPeriodDays = 7 | 30 | 90;

export interface ActionableJob {
  _id: string;
  ownerPublicKey: string;
  contentHash: string;
  status: VerificationJobState;
  createdAt: string;
  updatedAt: string;
  certificateId?: string;
  errorMessage?: string;
  filename?: string;
  fileName?: string;
  durationMs?: number;
}

export interface JobStatusCountsSummary {
  queued: number;
  running: number;
  succeeded: number;
  failed: number;
}

export interface JobUsageSummaryPayload {
  period: {
    from: string;
    to: string;
  };
  totalJobs: number;
  statusCounts: JobStatusCountsSummary;
  /** Percentage in the 0–100 range as returned by `/api/v1/developer/usage/summary`. */
  successRate: number;
  /** Optional server-provided average processing time in milliseconds. */
  avgProcessingTimeMs?: number | null;
  averageProcessingTimeMs?: number | null;
  apps?: Array<{
    appId: string;
    jobCount: number;
    statusCounts: JobStatusCountsSummary;
  }>;
}

export interface VerificationJobStatsPayload {
  counts: Record<VerificationJobState, number>;
  total: number;
  /** Ratio in the 0–1 range as returned by `/api/v1/verification/jobs/stats`. */
  successRate: number;
  avgProcessingTimeMs?: number | null;
}

export interface JobMetricsSummary {
  period: {
    from: string;
    to: string;
  };
  totalJobs: number;
  /** Percentage normalized to 0–100. */
  successRate: number;
  /** Mean duration in milliseconds, or `null` when unavailable. */
  avgProcessingTimeMs: number | null;
  /** Number of jobs included in the avg processing time calculation. */
  processingTimeSampleCount: number;
  failedCount: number;
  queuedCount: number;
  runningCount: number;
  succeededCount: number;
  source: "usage-summary" | "verification-stats";
}

export interface JobActionItemResult {
  jobId: string;
  ok: boolean;
  message?: string;
  updatedJob?: ActionableJob;
}

export interface JobBatchActionResult {
  action: JobActionType;
  succeeded: JobActionItemResult[];
  failed: JobActionItemResult[];
}
