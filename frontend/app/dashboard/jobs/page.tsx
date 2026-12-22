"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useReducer } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2, RotateCcw, Search } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import {
  DEFAULT_JOB_FILTERS,
  JOB_STATUSES,
  listDeveloperJobs,
  type JobFilters,
  type JobSortField,
  type JobSortOrder,
  type JobStatusFilter,
} from "@/services/jobService";
import {
  INITIAL_JOB_MANAGEMENT_STATE,
  jobFiltersToSearchParams,
  jobManagementReducer,
  parseJobFiltersFromSearchParams,
} from "@/hooks/useJobManagement";

const STATUS_LABELS: Record<JobStatusFilter, string> = {
  all: "All statuses",
  pending: "Pending",
  processing: "Processing",
  tee_verifying: "TEE Verifying",
  minting: "Minting",
  completed: "Completed",
  failed: "Failed",
};

function JobsDashboardContent() {
  const { token } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const filters = useMemo(
    () => parseJobFiltersFromSearchParams(new URLSearchParams(searchParams?.toString() ?? "")),
    [searchParams],
  );

  const [state, dispatch] = useReducer(jobManagementReducer, {
    ...INITIAL_JOB_MANAGEMENT_STATE,
    filters,
  });

  const updateUrlFilters = useCallback(
    (updates: Partial<JobFilters>) => {
      const next: JobFilters = {
        ...filters,
        ...updates,
        page: updates.page !== undefined ? updates.page : 1,
      };
      dispatch({ type: "SET_FILTERS", payload: updates });
      const qs = jobFiltersToSearchParams(next).toString();
      const target = qs ? `${pathname}?${qs}` : pathname;
      router.replace(target, { scroll: false });
    },
    [filters, pathname, router],
  );

  const handleReset = useCallback(() => {
    dispatch({ type: "RESET_FILTERS" });
    router.replace(pathname, { scroll: false });
  }, [pathname, router]);

  useEffect(() => {
    const controller = new AbortController();
    dispatch({ type: "FETCH_START" });

    listDeveloperJobs(filters, { token, signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        dispatch({ type: "FETCH_SUCCESS", payload: result });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        dispatch({
          type: "FETCH_ERROR",
          error: err instanceof Error ? err.message : "Failed to load jobs.",
        });
      });

    return () => controller.abort();
  }, [filters, token]);

  const hasActiveFilters =
    filters.status !== DEFAULT_JOB_FILTERS.status ||
    filters.jobType !== "" ||
    filters.appId !== "" ||
    filters.createdFrom !== "" ||
    filters.createdTo !== "" ||
    filters.sortBy !== DEFAULT_JOB_FILTERS.sortBy ||
    filters.sortOrder !== DEFAULT_JOB_FILTERS.sortOrder;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Verification Jobs</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Filter and share verification job views using URL search parameters.
        </p>
      </div>

      <section
        aria-label="Job filters"
        className="grid gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-darkblue sm:grid-cols-2 lg:grid-cols-6"
      >
        <div>
          <label htmlFor="job-status-filter" className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
            Status
          </label>
          <select
            id="job-status-filter"
            value={filters.status}
            onChange={(e) => updateUrlFilters({ status: e.target.value as JobStatusFilter })}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
          >
            {JOB_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="job-type-filter" className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
            Job Type
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" aria-hidden="true" />
            <input
              id="job-type-filter"
              type="text"
              value={filters.jobType}
              placeholder="e.g. spv"
              onChange={(e) => updateUrlFilters({ jobType: e.target.value })}
              className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-8 pr-3 text-sm text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label htmlFor="job-app-filter" className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
            App ID
          </label>
          <input
            id="job-app-filter"
            type="text"
            value={filters.appId}
            placeholder="Filter by app ID"
            onChange={(e) => updateUrlFilters({ appId: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
          />
        </div>

        <div>
          <label htmlFor="job-from-filter" className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
            Created From
          </label>
          <input
            id="job-from-filter"
            type="date"
            value={filters.createdFrom}
            onChange={(e) => updateUrlFilters({ createdFrom: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
          />
        </div>

        <div>
          <label htmlFor="job-sort-filter" className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
            Sort By
          </label>
          <select
            id="job-sort-filter"
            value={`${filters.sortBy}:${filters.sortOrder}`}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split(":") as [JobSortField, JobSortOrder];
              updateUrlFilters({ sortBy, sortOrder });
            }}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
          >
            <option value="createdAt:desc">Newest first</option>
            <option value="createdAt:asc">Oldest first</option>
            <option value="updatedAt:desc">Recently updated</option>
            <option value="status:asc">Status (A-Z)</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={handleReset}
            disabled={!hasActiveFilters}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:text-gray-200 dark:hover:bg-white/5"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset filters
          </button>
        </div>
      </section>

      {state.isLoading && (
        <p role="status" className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading jobs…
        </p>
      )}

      {state.error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      )}

      {!state.isLoading && !state.error && state.jobs.length === 0 && (
        <p className="rounded-2xl border border-dashed border-gray-200 p-8 text-center text-sm text-gray-500 dark:border-white/10 dark:text-gray-400">
          No jobs match the current filters.
        </p>
      )}

      {!state.isLoading && !state.error && state.jobs.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-white/10 dark:bg-darkblue">
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm dark:divide-white/10">
            <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500 dark:bg-white/5 dark:text-gray-400">
              <tr>
                <th className="px-4 py-3">Job ID</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Content Hash</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/5">
              {state.jobs.map((job) => (
                <tr key={job._id}>
                  <td className="px-4 py-3 font-mono text-xs text-gray-900 dark:text-white">{job._id}</td>
                  <td className="px-4 py-3 capitalize text-gray-700 dark:text-gray-300">{job.status}</td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-600 dark:text-gray-400">{job.contentHash}</td>
                  <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400">{job.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function JobsDashboardPage() {
  return (
    <Suspense
      fallback={
        <div role="status" className="mx-auto flex max-w-6xl items-center gap-2 py-8 text-sm text-gray-500 dark:text-gray-400">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading job dashboard…
        </div>
      }
    >
      <JobsDashboardContent />
    </Suspense>
  );
}
