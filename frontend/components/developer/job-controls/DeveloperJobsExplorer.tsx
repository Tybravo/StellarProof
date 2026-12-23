"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Clock, FileText, Loader2, RefreshCw, SearchX } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { listDeveloperJobs } from "@/services/jobQueryService";
import type {
  DeveloperJob,
  JobFilterState,
  JobSortState,
} from "@/types/developerJob";
import {
  DEFAULT_JOB_FILTERS,
  DEFAULT_JOB_SORT,
  filterAndSortJobs,
  formatJobDuration,
  getFileTypeLabel,
  getStatusMeta,
  hasActiveJobFilters,
  isDateRangeInvalid,
  resolveJobDurationMs,
  resolveJobFileType,
  resolveJobFilename,
  resolveJobId,
} from "@/utils/jobFilters";
import { cn } from "@/utils/cn";
import { JobControlsToolbar } from "./JobControlsToolbar";

const PAGE_LIMIT = 100;

function truncateMiddle(value: string, start = 8, end = 6): string {
  if (!value || value.length <= start + end + 3) return value;
  return `${value.slice(0, start)}…${value.slice(-end)}`;
}

function formatCreatedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
}

function StatusBadge({ status }: { status: DeveloperJob["status"] }) {
  const meta = getStatusMeta(status);
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
        meta.badgeClass,
      )}
    >
      {meta.label}
    </span>
  );
}

/**
 * Interactive developer jobs explorer connecting `JobControlsToolbar`
 * to `GET /api/v1/developer/jobs` with client-side refinement for
 * multi-status selection, file type, debounced ID/filename search,
 * and duration sorting.
 */
export function DeveloperJobsExplorer() {
  const { token } = useAuth();

  const [filters, setFilters] = useState<JobFilterState>({ ...DEFAULT_JOB_FILTERS });
  const [sort, setSort] = useState<JobSortState>({ ...DEFAULT_JOB_SORT });
  const [reloadTick, setReloadTick] = useState(0);

  const [jobs, setJobs] = useState<DeveloperJob[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);

  const dateRangeInvalid = isDateRangeInvalid(filters.dateFrom, filters.dateTo);

  // Extract backend-relevant query dependencies so typing search or toggling
  // client-side file type/duration does not trigger redundant network requests.
  const singleStatus = filters.statuses.length === 1 ? filters.statuses[0] : "";
  const backendSortBy = sort.sortBy === "duration" ? "createdAt" : sort.sortBy;

  useEffect(() => {
    if (!token || dateRangeInvalid) return;

    const controller = new AbortController();
    const requestFilters: JobFilterState = {
      search: "",
      statuses: singleStatus ? [singleStatus] : [],
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      fileType: "all",
    };
    const requestSort: JobSortState = {
      sortBy: backendSortBy,
      sortOrder: sort.sortOrder,
    };

    /* eslint-disable react-hooks/set-state-in-effect -- sync loading indicator with fetch lifecycle */
    setLoading(true);
    setError(null);
    /* eslint-enable react-hooks/set-state-in-effect */

    listDeveloperJobs({
      token,
      filters: requestFilters,
      sort: requestSort,
      pagination: { page: 1, limit: PAGE_LIMIT },
      signal: controller.signal,
    })
      .then((page) => {
        if (controller.signal.aborted) return;
        setJobs(page.items);
        setHasLoaded(true);
        setError(null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error
            ? err.message
            : "Failed to load verification jobs.";
        setError(message);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [
    token,
    singleStatus,
    filters.dateFrom,
    filters.dateTo,
    backendSortBy,
    sort.sortOrder,
    dateRangeInvalid,
    reloadTick,
  ]);

  const visibleJobs = useMemo(
    () => filterAndSortJobs(jobs, filters, sort),
    [jobs, filters, sort],
  );

  const handleReset = useCallback(() => {
    setFilters({ ...DEFAULT_JOB_FILTERS });
    setSort({ ...DEFAULT_JOB_SORT });
  }, []);

  if (!token) {
    return (
      <p
        role="status"
        className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500 dark:border-white/10 dark:bg-darkblue/40 dark:text-gray-400"
      >
        Sign in to search, filter, and sort your developer verification jobs.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setReloadTick((tick) => tick + 1)}
          disabled={loading || dateRangeInvalid}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-darkblue/60 dark:text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <RefreshCw
            className={cn("h-4 w-4", loading && "animate-spin")}
            aria-hidden="true"
          />
          Refresh
        </button>
      </div>

      <JobControlsToolbar
        filters={filters}
        sort={sort}
        onFiltersChange={setFilters}
        onSortChange={setSort}
        onReset={handleReset}
        resultCount={visibleJobs.length}
        totalCount={jobs.length}
      />

      {error && !dateRangeInvalid && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800/70 dark:bg-red-900/20 dark:text-red-300"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setReloadTick((tick) => tick + 1)}
            className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold hover:bg-red-100 dark:border-red-700 dark:hover:bg-red-900/40"
          >
            Try again
          </button>
        </div>
      )}

      {loading && !hasLoaded ? (
        <div
          role="status"
          className="flex items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white p-10 text-sm text-gray-500 dark:border-white/10 dark:bg-darkblue/40 dark:text-gray-400"
        >
          <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          Loading verification jobs…
        </div>
      ) : !error && visibleJobs.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-200 bg-white p-10 text-center dark:border-white/10 dark:bg-darkblue/40">
          <SearchX className="h-8 w-8 text-gray-400" aria-hidden="true" />
          <p className="text-sm font-medium text-gray-900 dark:text-white">
            {hasActiveJobFilters(filters)
              ? "No jobs match your current search or filters."
              : "No verification jobs found yet."}
          </p>
          {hasActiveJobFilters(filters) && (
            <button
              type="button"
              onClick={handleReset}
              className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : visibleJobs.length > 0 ? (
        <>
          {/* Desktop table view */}
          <div
            className="hidden overflow-x-auto rounded-2xl border border-gray-200 bg-white md:block dark:border-white/10 dark:bg-darkblue/50"
            role="region"
            aria-label="Verification jobs table"
            tabIndex={0}
          >
            <table className="w-full text-left text-sm text-gray-700 dark:text-gray-200">
              <caption className="sr-only">Developer verification jobs</caption>
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:border-white/10 dark:bg-white/5 dark:text-gray-400">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Job ID
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    File / Hash
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Type
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Duration
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Created
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                {visibleJobs.map((job) => {
                  const id = resolveJobId(job);
                  const filename = resolveJobFilename(job);
                  const fileType = resolveJobFileType(job);
                  const durationMs = resolveJobDurationMs(job);

                  return (
                    <tr
                      key={id}
                      className="transition-colors hover:bg-gray-50/70 dark:hover:bg-white/[0.03]"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-900 dark:text-white">
                        {truncateMiddle(id)}
                      </td>
                      <td className="max-w-[260px] truncate px-4 py-3">
                        {filename ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-gray-900 dark:text-white">
                            <FileText className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <span className="truncate">{filename}</span>
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-gray-500 dark:text-gray-400">
                            {truncateMiddle(job.contentHash)}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-600 dark:text-gray-300">
                        {getFileTypeLabel(fileType)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={job.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-gray-600 dark:text-gray-300">
                        {formatJobDuration(durationMs)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-600 dark:text-gray-300">
                        <time dateTime={job.createdAt}>{formatCreatedAt(job.createdAt)}</time>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <ul className="space-y-3 md:hidden" aria-label="Verification jobs list">
            {visibleJobs.map((job) => {
              const id = resolveJobId(job);
              const filename = resolveJobFilename(job);
              const fileType = resolveJobFileType(job);
              const durationMs = resolveJobDurationMs(job);

              return (
                <li
                  key={id}
                  className="space-y-2.5 rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-darkblue/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                        {filename || truncateMiddle(job.contentHash)}
                      </p>
                      <p className="font-mono text-xs text-gray-500 dark:text-gray-400">
                        ID: {truncateMiddle(id)}
                      </p>
                    </div>
                    <StatusBadge status={job.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                    <span>{getFileTypeLabel(fileType)}</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {formatJobDuration(durationMs)}
                    </span>
                    <time dateTime={job.createdAt}>{formatCreatedAt(job.createdAt)}</time>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </div>
  );
}

export default DeveloperJobsExplorer;
