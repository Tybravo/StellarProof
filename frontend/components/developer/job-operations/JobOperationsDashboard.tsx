"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { fetchDeveloperJobsForOperations } from "@/services/jobOperationsService";
import type {
  ActionableJob,
  JobBatchActionResult,
  VerificationJobState,
} from "@/types/jobOperations";
import { cn } from "@/utils/cn";
import { JobActionBar } from "./JobActionBar";
import { JobMetricsCards } from "./JobMetricsCards";

export interface JobOperationsDashboardProps {
  /** Optional handler wired when backend pause endpoints are available. */
  onPauseJob?: (jobId: string) => Promise<void> | void;
  /** Optional handler wired when backend resume endpoints are available. */
  onResumeJob?: (jobId: string) => Promise<void> | void;
}

const STATUS_BADGE: Record<VerificationJobState, { label: string; className: string }> = {
  pending: {
    label: "Pending",
    className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  },
  processing: {
    label: "Processing",
    className: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  },
  tee_verifying: {
    label: "TEE Verifying",
    className: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300",
  },
  minting: {
    label: "Minting",
    className: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  },
  completed: {
    label: "Completed",
    className: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  },
  failed: {
    label: "Failed",
    className: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  },
};

function truncateMiddle(value: string, start = 8, end = 6): string {
  if (!value || value.length <= start + end + 3) return value;
  return `${value.slice(0, start)}…${value.slice(-end)}`;
}

/**
 * Combined dashboard view bringing together Job Metrics Summary Cards (#967)
 * and batch-aware Job Action Controls (#966) backed by live developer APIs.
 */
export function JobOperationsDashboard({
  onPauseJob,
  onResumeJob,
}: JobOperationsDashboardProps) {
  const { token } = useAuth();

  const [refreshTick, setRefreshTick] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [pausedIds, setPausedIds] = useState<Set<string>>(() => new Set());
  const [result, setResult] = useState<{
    key: string;
    state: "ready" | "error";
    jobs?: ActionableJob[];
    message?: string;
  } | null>(null);

  const requestKey = `${token ?? ""}:${refreshTick}`;

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    fetchDeveloperJobsForOperations({ token, limit: 100, signal: controller.signal })
      .then((jobs) => {
        if (!controller.signal.aborted) {
          setResult({ key: requestKey, state: "ready", jobs });
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error ? err.message : "Failed to load verification jobs.";
        setResult({ key: requestKey, state: "error", message });
      });
    return () => controller.abort();
  }, [token, requestKey]);

  const jobs = useMemo(
    () => (result?.key === requestKey && result.state === "ready" ? result.jobs ?? [] : []),
    [result, requestKey],
  );
  const error =
    result?.key === requestKey && result.state === "error"
      ? result.message ?? "Failed to load verification jobs."
      : null;
  const isLoading = Boolean(token) && result?.key !== requestKey;

  const selectedJobs = useMemo(
    () => jobs.filter((job) => selectedIds.has(job._id)),
    [jobs, selectedIds],
  );

  const allSelected = jobs.length > 0 && selectedJobs.length === jobs.length;

  const toggleJob = (jobId: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(jobId)) {
        next.delete(jobId);
      } else {
        next.add(jobId);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(jobs.map((job) => job._id)));
    }
  };

  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const handleActionComplete = useCallback((actionResult: JobBatchActionResult) => {
    if (actionResult.succeeded.length > 0) {
      if (actionResult.action === "pause") {
        setPausedIds((current) => {
          const next = new Set(current);
          actionResult.succeeded.forEach((item) => next.add(item.jobId));
          return next;
        });
      } else if (actionResult.action === "resume") {
        setPausedIds((current) => {
          const next = new Set(current);
          actionResult.succeeded.forEach((item) => next.delete(item.jobId));
          return next;
        });
      }

      setSelectedIds((current) => {
        const next = new Set(current);
        actionResult.succeeded.forEach((item) => next.delete(item.jobId));
        return next;
      });
      setRefreshTick((tick) => tick + 1);
    }
  }, []);

  return (
    <div className="space-y-6">
      <JobMetricsCards refreshKey={refreshTick} />

      {!token ? (
        <p
          role="status"
          className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500 dark:border-white/10 dark:bg-darkblue/40 dark:text-gray-400"
        >
          Sign in to manage verification job actions.
        </p>
      ) : (
        <section aria-label="Developer jobs queue" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
              Recent jobs
            </h2>
            <button
              type="button"
              onClick={() => setRefreshTick((tick) => tick + 1)}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:border-primary disabled:opacity-60 dark:border-white/10 dark:bg-darkblue/60 dark:text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", isLoading && "animate-spin")}
                aria-hidden="true"
              />
              Refresh jobs
            </button>
          </div>

          <JobActionBar
            selectedJobs={selectedJobs}
            token={token}
            pausedIds={pausedIds}
            onClearSelection={handleClearSelection}
            onActionComplete={handleActionComplete}
            onPauseJob={onPauseJob}
            onResumeJob={onResumeJob}
          />

          {error && (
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
                onClick={() => setRefreshTick((tick) => tick + 1)}
                className="rounded-lg border border-red-300 px-3 py-1 text-xs font-semibold hover:bg-red-100 dark:border-red-700 dark:hover:bg-red-900/40"
              >
                Try again
              </button>
            </div>
          )}

          {isLoading ? (
            <div
              role="status"
              className="flex items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white p-10 text-sm text-gray-500 dark:border-white/10 dark:bg-darkblue/40 dark:text-gray-400"
            >
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              Loading jobs…
            </div>
          ) : !error && jobs.length === 0 ? (
            <p className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500 dark:border-white/10 dark:bg-darkblue/40 dark:text-gray-400">
              No verification jobs found yet.
            </p>
          ) : jobs.length > 0 ? (
            <div
              className="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-white/10 dark:bg-darkblue/50"
              role="region"
              aria-label="Selectable verification jobs"
              tabIndex={0}
            >
              <table className="w-full text-left text-sm text-gray-700 dark:text-gray-200">
                <caption className="sr-only">
                  Select jobs to retry, cancel, pause, or resume
                </caption>
                <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:border-white/10 dark:bg-white/5 dark:text-gray-400">
                  <tr>
                    <th scope="col" className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleAll}
                        aria-label="Select all jobs"
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                      />
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Job ID
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Hash / File
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Created
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {jobs.map((job) => {
                    const checked = selectedIds.has(job._id);
                    const isPaused = pausedIds.has(job._id);
                    const badge = STATUS_BADGE[job.status];

                    return (
                      <tr
                        key={job._id}
                        className={cn(
                          "transition-colors hover:bg-gray-50/70 dark:hover:bg-white/[0.03]",
                          checked && "bg-primary/5 dark:bg-primary/10",
                        )}
                      >
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleJob(job._id)}
                            aria-label={`Select job ${job._id}`}
                            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                          />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-900 dark:text-white">
                          {truncateMiddle(job._id)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
                                badge.className,
                              )}
                            >
                              {badge.label}
                            </span>
                            {isPaused && (
                              <span className="inline-flex whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                                Paused
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="max-w-[240px] truncate px-4 py-3 text-xs">
                          {job.filename || job.fileName || (
                            <span className="font-mono text-gray-500 dark:text-gray-400">
                              {truncateMiddle(job.contentHash)}
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-600 dark:text-gray-300">
                          <time dateTime={job.createdAt}>
                            {new Date(job.createdAt).toLocaleString()}
                          </time>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
}

export default JobOperationsDashboard;
