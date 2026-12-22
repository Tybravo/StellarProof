"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import JobStatusBadge from "@/components/developer/JobStatusBadge";
import JobDetailDrawer from "@/components/developer/JobDetailDrawer";
import {
  getDeveloperJobById,
  listDeveloperJobs,
} from "@/services/developerJobService";
import type {
  BackendVerificationStatus,
  DeveloperJobDetail,
  DeveloperJobListItem,
} from "@/types/jobs";

const PAGE_SIZE = 20;

const STATUS_FILTER_OPTIONS: Array<{ label: string; value: "" | BackendVerificationStatus }> = [
  { label: "All statuses", value: "" },
  { label: "Queued (Pending)", value: "pending" },
  { label: "Processing", value: "processing" },
  { label: "TEE Verifying", value: "tee_verifying" },
  { label: "Minting", value: "minting" },
  { label: "Succeeded (Completed)", value: "completed" },
  { label: "Failed", value: "failed" },
];

export default function DeveloperJobsPage() {
  const { token } = useAuth();

  const [jobs, setJobs] = useState<DeveloperJobListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<"" | BackendVerificationStatus>("");
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [settledListKey, setSettledListKey] = useState<string | null>(null);
  const listKey = `${token ?? ""}:${page}:${statusFilter}:${reloadToken}`;
  const isLoading = Boolean(token) && settledListKey !== listKey;

  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [selectedJob, setSelectedJob] = useState<DeveloperJobDetail | null>(null);
  const [settledDrawerKey, setSettledDrawerKey] = useState<string | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [drawerReloadToken, setDrawerReloadToken] = useState(0);
  const drawerKey = `${selectedJobId ?? ""}:${token ?? ""}:${drawerReloadToken}`;
  const drawerLoading = Boolean(selectedJobId && token) && settledDrawerKey !== drawerKey;

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    listDeveloperJobs({
      token,
      signal: controller.signal,
      page,
      limit: PAGE_SIZE,
      status: statusFilter || undefined,
    })
      .then((res) => {
        if (controller.signal.aborted) return;
        setJobs(res.data);
        setTotal(res.total);
        setTotalPages(Math.max(1, res.totalPages));
        setError(null);
        setSettledListKey(listKey);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to load developer jobs.");
        setSettledListKey(listKey);
      });

    return () => controller.abort();
  }, [token, page, statusFilter, reloadToken, listKey]);

  useEffect(() => {
    if (!selectedJobId || !token) return;
    const controller = new AbortController();

    getDeveloperJobById(selectedJobId, { token, signal: controller.signal })
      .then((detail) => {
        if (controller.signal.aborted) return;
        setSelectedJob(detail);
        setDrawerError(null);
        setSettledDrawerKey(drawerKey);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setDrawerError(err instanceof Error ? err.message : "Failed to load job details.");
        setSettledDrawerKey(drawerKey);
      });

    return () => controller.abort();
  }, [selectedJobId, token, drawerReloadToken, drawerKey]);

  const handleOpenJob = useCallback((job: DeveloperJobListItem) => {
    setSelectedJobId(job._id);
    setSelectedJob({ ...job });
    setDrawerError(null);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setSelectedJobId(null);
    setSelectedJob(null);
    setDrawerError(null);
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Developer Jobs
          </h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Inspect verification job statuses, CIDs, SPV attestations, and execution logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="sr-only" htmlFor="job-status-filter">
            Filter by job status
          </label>
          <select
            id="job-status-filter"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value as "" | BackendVerificationStatus);
            }}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 dark:border-white/10 dark:bg-darkblue dark:text-gray-200"
          >
            {STATUS_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value || "all"} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setReloadToken((v) => v + 1)}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:border-primary disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:text-gray-300"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadToken((v) => v + 1)}
            className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium hover:bg-red-100 dark:border-red-700 dark:hover:bg-red-900/40"
          >
            Try again
          </button>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-white/10 dark:bg-white/[0.03]">
        {isLoading ? (
          <div className="space-y-3 p-6">
            <div className="h-10 animate-pulse rounded-lg bg-gray-100 dark:bg-white/5" />
            <div className="h-10 animate-pulse rounded-lg bg-gray-100 dark:bg-white/5" />
            <div className="h-10 animate-pulse rounded-lg bg-gray-100 dark:bg-white/5" />
          </div>
        ) : jobs.length === 0 ? (
          <p
            role="status"
            className="p-8 text-center text-sm text-gray-500 dark:text-gray-400"
          >
            No verification jobs found{statusFilter ? " for this status" : ""}.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50/70 text-xs uppercase text-gray-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-gray-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Job ID</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Content Hash</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr
                    key={job._id}
                    className="border-t border-gray-100 transition-colors hover:bg-gray-50/80 dark:border-white/5 dark:hover:bg-white/[0.03]"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-gray-900 dark:text-gray-100">
                      {job._id}
                    </td>
                    <td className="px-4 py-3">
                      <JobStatusBadge status={job.status} size="sm" />
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 font-mono text-xs text-gray-600 dark:text-gray-400">
                      {job.contentHash}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-600 dark:text-gray-400">
                      {new Date(job.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenJob(job)}
                        className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/5 dark:border-white/10 dark:hover:bg-primary/10"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {total > PAGE_SIZE ? (
          <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3 text-xs text-gray-600 dark:border-white/10 dark:text-gray-400">
            <span>
              Page {page} of {totalPages} ({total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-gray-200 px-2.5 py-1 disabled:opacity-50 dark:border-white/10"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-gray-200 px-2.5 py-1 disabled:opacity-50 dark:border-white/10"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <JobDetailDrawer
        open={Boolean(selectedJobId)}
        onClose={handleCloseDrawer}
        job={selectedJob}
        isLoading={drawerLoading}
        error={drawerError}
        onRetry={() => setDrawerReloadToken((v) => v + 1)}
      />
    </div>
  );
}
