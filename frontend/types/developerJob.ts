/**
 * Typed models for developer verification jobs and their filter, sort,
 * and debounced search state.
 *
 * Aligns with `GET /api/v1/developer/jobs` in
 * `backend/src/types/developer.types.ts` and
 * `backend/src/types/verification.types.ts`.
 */

export type DeveloperJobStatus =
  | "pending"
  | "processing"
  | "tee_verifying"
  | "minting"
  | "completed"
  | "failed";

export type JobFileType =
  | "image"
  | "video"
  | "audio"
  | "document"
  | "archive"
  | "other";

export type JobFileTypeFilter = "all" | JobFileType;

export type JobSortField = "createdAt" | "duration" | "status";

export type JobSortOrder = "asc" | "desc";

export interface JobTimelineEntry {
  stage: DeveloperJobStatus;
  at: string;
  actor: "worker" | "oracle" | "user";
  txHash?: string;
}

/**
 * Job record returned by `GET /api/v1/developer/jobs`, with optional metadata
 * fields that enriched or future API payloads may include.
 */
export interface DeveloperJob {
  _id: string;
  id?: string;
  ownerPublicKey: string;
  contentHash: string;
  status: DeveloperJobStatus;
  createdAt: string;
  updatedAt: string;
  certificateId?: string;
  errorMessage?: string;
  filename?: string;
  fileName?: string;
  fileType?: string;
  mimeType?: string;
  durationMs?: number;
  requestId?: string;
  assetId?: string;
  manifestId?: string;
  stellarTransactionHash?: string;
  timeline?: JobTimelineEntry[];
}

export interface JobFilterState {
  /** Debounced search query matching job ID or filename (with hash/request ID fallback). */
  search: string;
  /** Selected statuses; an empty array represents all statuses. */
  statuses: DeveloperJobStatus[];
  /** Inclusive start date in `YYYY-MM-DD` format (empty when unset). */
  dateFrom: string;
  /** Inclusive end date in `YYYY-MM-DD` format (empty when unset). */
  dateTo: string;
  /** Selected file type filter. */
  fileType: JobFileTypeFilter;
}

export interface JobSortState {
  sortBy: JobSortField;
  sortOrder: JobSortOrder;
}

export interface DeveloperJobsPagination {
  page: number;
  limit: number;
}

export interface ListDeveloperJobsApiResponse {
  success: true;
  data: DeveloperJob[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface DeveloperJobsPage {
  items: DeveloperJob[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
