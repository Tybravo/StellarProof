import type {
  DeveloperJob,
  DeveloperJobStatus,
  DeveloperJobsPagination,
  JobFileType,
  JobFilterState,
  JobSortField,
  JobSortState,
} from "@/types/developerJob";

export const JOB_SEARCH_DEBOUNCE_MS = 300;

export const DEFAULT_JOB_FILTERS: JobFilterState = {
  search: "",
  statuses: [],
  dateFrom: "",
  dateTo: "",
  fileType: "all",
};

export const DEFAULT_JOB_SORT: JobSortState = {
  sortBy: "createdAt",
  sortOrder: "desc",
};

export interface JobStatusOption {
  value: DeveloperJobStatus;
  label: string;
  order: number;
  chipClass: string;
  badgeClass: string;
}

export const JOB_STATUS_OPTIONS: JobStatusOption[] = [
  {
    value: "pending",
    label: "Pending",
    order: 0,
    chipClass:
      "border-yellow-300 bg-yellow-50 text-yellow-800 dark:border-yellow-700/70 dark:bg-yellow-900/25 dark:text-yellow-300",
    badgeClass:
      "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  },
  {
    value: "processing",
    label: "Processing",
    order: 1,
    chipClass:
      "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-700/70 dark:bg-blue-900/25 dark:text-blue-300",
    badgeClass:
      "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  },
  {
    value: "tee_verifying",
    label: "TEE Verifying",
    order: 2,
    chipClass:
      "border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-700/70 dark:bg-indigo-900/25 dark:text-indigo-300",
    badgeClass:
      "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300",
  },
  {
    value: "minting",
    label: "Minting",
    order: 3,
    chipClass:
      "border-purple-300 bg-purple-50 text-purple-800 dark:border-purple-700/70 dark:bg-purple-900/25 dark:text-purple-300",
    badgeClass:
      "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  },
  {
    value: "completed",
    label: "Completed",
    order: 4,
    chipClass:
      "border-green-300 bg-green-50 text-green-800 dark:border-green-700/70 dark:bg-green-900/25 dark:text-green-300",
    badgeClass:
      "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  },
  {
    value: "failed",
    label: "Failed",
    order: 5,
    chipClass:
      "border-red-300 bg-red-50 text-red-800 dark:border-red-700/70 dark:bg-red-900/25 dark:text-red-300",
    badgeClass:
      "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  },
];

const STATUS_META_BY_VALUE: Record<DeveloperJobStatus, JobStatusOption> =
  Object.fromEntries(
    JOB_STATUS_OPTIONS.map((option) => [option.value, option]),
  ) as Record<DeveloperJobStatus, JobStatusOption>;

export const JOB_FILE_TYPE_OPTIONS: { value: "all" | JobFileType; label: string }[] = [
  { value: "all", label: "All file types" },
  { value: "image", label: "Image" },
  { value: "video", label: "Video" },
  { value: "audio", label: "Audio" },
  { value: "document", label: "Document" },
  { value: "archive", label: "Archive" },
  { value: "other", label: "Other" },
];

export const JOB_SORT_OPTIONS: { value: JobSortField; label: string }[] = [
  { value: "createdAt", label: "Created time" },
  { value: "duration", label: "Duration" },
  { value: "status", label: "Status" },
];

const FILE_EXTENSION_MAP: Record<string, JobFileType> = {
  // Image
  jpg: "image",
  jpeg: "image",
  png: "image",
  gif: "image",
  webp: "image",
  svg: "image",
  bmp: "image",
  avif: "image",
  heic: "image",
  tiff: "image",
  // Video
  mp4: "video",
  mov: "video",
  avi: "video",
  mkv: "video",
  webm: "video",
  wmv: "video",
  m4v: "video",
  // Audio
  mp3: "audio",
  wav: "audio",
  flac: "audio",
  aac: "audio",
  ogg: "audio",
  m4a: "audio",
  // Document
  pdf: "document",
  doc: "document",
  docx: "document",
  txt: "document",
  md: "document",
  csv: "document",
  xls: "document",
  xlsx: "document",
  ppt: "document",
  pptx: "document",
  json: "document",
  xml: "document",
  // Archive
  zip: "archive",
  tar: "archive",
  gz: "archive",
  rar: "archive",
  "7z": "archive",
};

const KNOWN_FILE_TYPES = new Set<JobFileType>([
  "image",
  "video",
  "audio",
  "document",
  "archive",
  "other",
]);

const TERMINAL_STATUSES = new Set<DeveloperJobStatus>(["completed", "failed"]);

export function getStatusMeta(status: DeveloperJobStatus): JobStatusOption {
  return (
    STATUS_META_BY_VALUE[status] ?? {
      value: status,
      label: status,
      order: 99,
      chipClass:
        "border-gray-300 bg-gray-100 text-gray-700 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300",
      badgeClass:
        "bg-gray-100 text-gray-800 dark:bg-white/10 dark:text-gray-300",
    }
  );
}

export function getFileTypeLabel(fileType: JobFileType): string {
  return (
    JOB_FILE_TYPE_OPTIONS.find((option) => option.value === fileType)?.label ??
    "Other"
  );
}

export function resolveJobId(job: DeveloperJob): string {
  return job._id || job.id || "";
}

export function resolveJobFilename(job: DeveloperJob): string {
  return job.filename || job.fileName || "";
}

function classifyMimeOrType(raw?: string): JobFileType | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return null;

  if (KNOWN_FILE_TYPES.has(normalized as JobFileType)) {
    return normalized as JobFileType;
  }

  if (normalized.startsWith("image/")) return "image";
  if (normalized.startsWith("video/")) return "video";
  if (normalized.startsWith("audio/")) return "audio";
  if (
    normalized === "application/pdf" ||
    normalized === "application/json" ||
    normalized === "application/xml" ||
    normalized.startsWith("text/") ||
    normalized.includes("word") ||
    normalized.includes("spreadsheet") ||
    normalized.includes("presentation")
  ) {
    return "document";
  }
  if (
    normalized.includes("zip") ||
    normalized.includes("tar") ||
    normalized.includes("gzip") ||
    normalized.includes("rar") ||
    normalized.includes("7z") ||
    normalized.includes("compressed")
  ) {
    return "archive";
  }

  const ext = normalized.replace(/^\./, "");
  return FILE_EXTENSION_MAP[ext] ?? null;
}

/**
 * Classifies a job's file type from `fileType`, `mimeType`, or its filename
 * extension. Returns `"other"` when no metadata is available.
 */
export function resolveJobFileType(job: DeveloperJob): JobFileType {
  const fromExplicit =
    classifyMimeOrType(job.fileType) ?? classifyMimeOrType(job.mimeType);
  if (fromExplicit) return fromExplicit;

  const filename = resolveJobFilename(job);
  const dotIndex = filename.lastIndexOf(".");
  if (dotIndex > -1 && dotIndex < filename.length - 1) {
    const ext = filename.slice(dotIndex + 1).toLowerCase();
    if (ext in FILE_EXTENSION_MAP) {
      return FILE_EXTENSION_MAP[ext];
    }
  }

  return "other";
}

/**
 * Resolves a job's duration in milliseconds. Prefers an explicit `durationMs`,
 * falls back to timeline span, and for terminal jobs falls back to
 * `updatedAt - createdAt`. Returns `null` when duration cannot be determined.
 */
export function resolveJobDurationMs(job: DeveloperJob): number | null {
  if (
    typeof job.durationMs === "number" &&
    Number.isFinite(job.durationMs) &&
    job.durationMs >= 0
  ) {
    return job.durationMs;
  }

  if (job.timeline && job.timeline.length >= 2) {
    const timestamps = job.timeline
      .map((entry) => Date.parse(entry.at))
      .filter((ts) => Number.isFinite(ts));
    if (timestamps.length >= 2) {
      const span = Math.max(...timestamps) - Math.min(...timestamps);
      if (span >= 0) return span;
    }
  }

  if (TERMINAL_STATUSES.has(job.status)) {
    const start = Date.parse(job.createdAt);
    const end = Date.parse(job.updatedAt);
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
      return end - start;
    }
  }

  return null;
}

export function formatJobDuration(durationMs: number | null): string {
  if (durationMs === null || !Number.isFinite(durationMs) || durationMs < 0) {
    return "—";
  }
  if (durationMs < 1000) return `${Math.round(durationMs)} ms`;

  const totalSeconds = durationMs / 1000;
  if (totalSeconds < 60) return `${totalSeconds.toFixed(1)} s`;

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.round(totalSeconds % 60);
  if (minutes < 60) return `${minutes}m ${seconds}s`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

/**
 * Parses a `YYYY-MM-DD` date string into UTC day-boundary milliseconds.
 */
function parseDateBoundary(dateStr: string, boundary: "start" | "end"): number | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  const iso = isDateOnly
    ? `${trimmed}T${boundary === "start" ? "00:00:00.000Z" : "23:59:59.999Z"}`
    : trimmed;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

export function isDateRangeInvalid(dateFrom: string, dateTo: string): boolean {
  if (!dateFrom || !dateTo) return false;
  const fromMs = parseDateBoundary(dateFrom, "start");
  const toMs = parseDateBoundary(dateTo, "end");
  if (fromMs === null || toMs === null) return false;
  return fromMs > toMs;
}

/**
 * Filters jobs by debounced search query (job ID, filename, or correlation ID/hash),
 * status list, inclusive date range, and file type.
 */
export function filterJobs(
  jobs: DeveloperJob[],
  filters: JobFilterState,
): DeveloperJob[] {
  if (isDateRangeInvalid(filters.dateFrom, filters.dateTo)) {
    return [];
  }

  const normalizedQuery = filters.search.trim().toLowerCase();
  const statusSet =
    filters.statuses.length > 0 ? new Set(filters.statuses) : null;
  const fromMs = parseDateBoundary(filters.dateFrom, "start");
  const toMs = parseDateBoundary(filters.dateTo, "end");

  return jobs.filter((job) => {
    if (statusSet && !statusSet.has(job.status)) {
      return false;
    }

    if (fromMs !== null || toMs !== null) {
      const createdMs = Date.parse(job.createdAt);
      if (!Number.isFinite(createdMs)) return false;
      if (fromMs !== null && createdMs < fromMs) return false;
      if (toMs !== null && createdMs > toMs) return false;
    }

    if (filters.fileType !== "all") {
      if (resolveJobFileType(job) !== filters.fileType) {
        return false;
      }
    }

    if (normalizedQuery) {
      const idMatch = resolveJobId(job).toLowerCase().includes(normalizedQuery);
      const filenameMatch = resolveJobFilename(job)
        .toLowerCase()
        .includes(normalizedQuery);
      const hashMatch = (job.contentHash ?? "")
        .toLowerCase()
        .includes(normalizedQuery);
      const requestIdMatch = (job.requestId ?? "")
        .toLowerCase()
        .includes(normalizedQuery);

      if (!idMatch && !filenameMatch && !hashMatch && !requestIdMatch) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Returns a new sorted array of jobs. Missing durations always sort after
 * known durations regardless of sort direction.
 */
export function sortJobs(
  jobs: DeveloperJob[],
  sort: JobSortState,
): DeveloperJob[] {
  const factor = sort.sortOrder === "asc" ? 1 : -1;

  return [...jobs].sort((a, b) => {
    let comparison = 0;

    if (sort.sortBy === "createdAt") {
      const aMs = Date.parse(a.createdAt) || 0;
      const bMs = Date.parse(b.createdAt) || 0;
      comparison = (aMs - bMs) * factor;
    } else if (sort.sortBy === "duration") {
      const aDur = resolveJobDurationMs(a);
      const bDur = resolveJobDurationMs(b);
      if (aDur === null && bDur === null) {
        comparison = 0;
      } else if (aDur === null) {
        return 1;
      } else if (bDur === null) {
        return -1;
      } else {
        comparison = (aDur - bDur) * factor;
      }
    } else if (sort.sortBy === "status") {
      comparison =
        (getStatusMeta(a.status).order - getStatusMeta(b.status).order) * factor;
    }

    if (comparison !== 0) return comparison;

    // Deterministic tie-breaker: newest first, then lexical ID.
    const createdDiff = (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
    if (createdDiff !== 0) return createdDiff;
    return resolveJobId(a).localeCompare(resolveJobId(b));
  });
}

export function filterAndSortJobs(
  jobs: DeveloperJob[],
  filters: JobFilterState,
  sort: JobSortState,
): DeveloperJob[] {
  return sortJobs(filterJobs(jobs, filters), sort);
}

export function countActiveJobFilters(filters: JobFilterState): number {
  let count = 0;
  if (filters.search.trim()) count += 1;
  count += filters.statuses.length;
  if (filters.dateFrom) count += 1;
  if (filters.dateTo) count += 1;
  if (filters.fileType !== "all") count += 1;
  return count;
}

export function hasActiveJobFilters(filters: JobFilterState): boolean {
  return countActiveJobFilters(filters) > 0;
}

/**
 * Serializes UI filter/sort state into query params accepted by
 * `GET /api/v1/developer/jobs`.
 *
 * - Single status is forwarded to the backend; multiple statuses are filtered client-side.
 * - `duration` sorting is not a backend sort field, so `createdAt` is requested
 *   and duration ordering is applied client-side.
 */
export function buildDeveloperJobsQueryParams(
  filters: JobFilterState,
  sort: JobSortState,
  pagination?: Partial<DeveloperJobsPagination>,
): URLSearchParams {
  const params = new URLSearchParams();

  if (pagination?.page && pagination.page >= 1) {
    params.set("page", String(Math.floor(pagination.page)));
  }
  if (pagination?.limit && pagination.limit >= 1) {
    params.set("limit", String(Math.min(200, Math.floor(pagination.limit))));
  }

  if (filters.statuses.length === 1) {
    params.set("status", filters.statuses[0]);
  }

  if (filters.dateFrom && !isDateRangeInvalid(filters.dateFrom, filters.dateTo)) {
    const startMs = parseDateBoundary(filters.dateFrom, "start");
    if (startMs !== null) {
      params.set("createdFrom", new Date(startMs).toISOString());
    }
  }

  if (filters.dateTo && !isDateRangeInvalid(filters.dateFrom, filters.dateTo)) {
    const endMs = parseDateBoundary(filters.dateTo, "end");
    if (endMs !== null) {
      params.set("createdTo", new Date(endMs).toISOString());
    }
  }

  const backendSortBy = sort.sortBy === "duration" ? "createdAt" : sort.sortBy;
  params.set("sortBy", backendSortBy);
  params.set("sortOrder", sort.sortOrder);

  return params;
}
