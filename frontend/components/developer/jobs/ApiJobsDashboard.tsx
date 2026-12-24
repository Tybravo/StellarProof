"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  LayoutGrid,
  List,
  RefreshCw,
  Table2,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  getVerificationJobStats,
  listVerificationJobs,
  retryVerificationJob,
  type JobStats,
  type VerificationJob,
  type VerificationJobStatus,
} from "@/services/verificationJobsService";
import JobListView from "./JobListView";
import JobGridView from "./JobGridView";
import JobTableView from "./JobTableView";

export type JobViewMode = "list" | "grid" | "table";
export type DateRangePreset = "all" | "24h" | "7d" | "30d" | "custom";

export const PAGE_SIZE = 20;
const VIEW_STORAGE_KEY = "apiJobsViewPreference";

const BUTTON =
  "inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:border-primary disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:text-gray-300";

const VIEW_MODES: { id: JobViewMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "list", label: "List", icon: List },
  { id: "grid", label: "Grid", icon: LayoutGrid },
  { id: "table", label: "Table", icon: Table2 },
];

function readViewPreference(): JobViewMode {
  if (typeof window === "undefined") return "table";
  try {
    const stored = window.localStorage.getItem(VIEW_STORAGE_KEY);
    if (stored === "list" || stored === "grid" || stored === "table") return stored;
  } catch {
    // localStorage unavailable (e.g. privacy mode).
  }
  return "table";
}

function resolveDateRange(
  preset: DateRangePreset,
  customFrom: string,
  customTo: string,
): { dateFrom?: string; dateTo?: string } {
  if (preset === "all") return {};
  if (preset === "custom") {
    return {
      dateFrom: customFrom ? new Date(`${customFrom}T00:00:00.000Z`).toISOString() : undefined,
      dateTo: customTo ? new Date(`${customTo}T23:59:59.999Z`).toISOString() : undefined,
    };
  }

  const now = new Date();
  const msByPreset: Record<Exclude<DateRangePreset, "all" | "custom">, number> = {
    "24h": 24 * 60 * 60 * 1000,
    "7d": 7 * 24 * 60 * 60 * 1000,
    "30d": 30 * 24 * 60 * 60 * 1000,
  };
  const from = new Date(now.getTime() - msByPreset[preset]);
  return {
    dateFrom: from.toISOString(),
    dateTo: now.toISOString(),
  };
}

interface StatCardProps {
  label: string;
  value: number | string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  isLoading: boolean;
}

function StatCard({ label, value, subtitle, icon: Icon, accentClass, isLoading }: StatCardProps) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.03]">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
          {label}
        </span>
        <Icon className={`h-4 w-4 ${accentClass}`} aria-hidden="true" />
      </div>
      {isLoading ? (
        <Skeleton className="mt-2 h-7 w-16" />
      ) : (
        <p className="mt-2 text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
          {value}
        </p>
      )}
      {subtitle && !isLoading && (
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{subtitle}</p>
      )}
    </div>
  );
}

/**
 * Issue #956: API Job Management Dashboard Shell.
 * Renders header stats, date-range selector, view-mode switcher (List/Grid/Table),
 * and delegates job rendering to the active view component.
 */
export default function ApiJobsDashboard() {
  const { token } = useAuth();

  const [viewMode, setViewMode] = useState<JobViewMode>(readViewPreference);
  const [datePreset, setDatePreset] = useState<DateRangePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [statusFilter, setStatusFilter] = useState<VerificationJobStatus | "">("");
  const [page, setPage] = useState(0);
  const [reloadCount, setReloadCount] = useState(0);

  const [jobsResult, setJobsResult] = useState<{
    key: string;
    jobs: VerificationJob[];
    total: number;
    error: string | null;
  } | null>(null);

  const [statsResult, setStatsResult] = useState<{
    key: string;
    stats: JobStats | null;
  } | null>(null);

  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const dateRange = useMemo(
    () => resolveDateRange(datePreset, customFrom, customTo),
    [datePreset, customFrom, customTo],
  );

  const jobsRequestKey = token
    ? `${token}:${statusFilter}:${dateRange.dateFrom ?? ""}:${dateRange.dateTo ?? ""}:${page}:${reloadCount}`
    : "";
  const statsRequestKey = token ? `${token}:${reloadCount}` : "";

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();

    listVerificationJobs(
      {
        status: statusFilter || undefined,
        dateFrom: dateRange.dateFrom,
        dateTo: dateRange.dateTo,
        limit: PAGE_SIZE,
        skip: page * PAGE_SIZE,
      },
      { token, signal: controller.signal },
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setJobsResult({
          key: jobsRequestKey,
          jobs: res.jobs,
          total: res.total,
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setJobsResult({
          key: jobsRequestKey,
          jobs: [],
          total: 0,
          error: err instanceof Error ? err.message : "Failed to load verification jobs.",
        });
      });

    return () => controller.abort();
  }, [token, statusFilter, dateRange.dateFrom, dateRange.dateTo, page, jobsRequestKey]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();

    getVerificationJobStats({ token, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setStatsResult({ key: statsRequestKey, stats: data });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatsResult({ key: statsRequestKey, stats: null });
        }
      });

    return () => controller.abort();
  }, [token, statsRequestKey]);

  const jobsLoading = Boolean(token) && jobsResult?.key !== jobsRequestKey;
  const jobs = jobsResult?.key === jobsRequestKey ? jobsResult.jobs : [];
  const total = jobsResult?.key === jobsRequestKey ? jobsResult.total : 0;
  const jobsError = jobsResult?.key === jobsRequestKey ? jobsResult.error : null;

  const statsLoading = Boolean(token) && statsResult?.key !== statsRequestKey;
  const stats = statsResult?.key === statsRequestKey ? statsResult.stats : null;

  const handleViewChange = useCallback((next: JobViewMode) => {
    setViewMode(next);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }, []);

  const handleRetryJob = useCallback(
    async (jobId: string) => {
      if (!token) return;
      setRetryingId(jobId);
      setActionError(null);
      try {
        await retryVerificationJob(jobId, { token });
        setReloadCount((c) => c + 1);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Unable to retry verification job.");
      } finally {
        setRetryingId(null);
      }
    },
    [token],
  );

  if (!token) {
    return (
      <p
        role="status"
        className="rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-500 dark:border-white/10 dark:text-gray-400"
      >
        Sign in to view your API verification jobs.
      </p>
    );
  }

  const activeCount = stats
    ? stats.counts.pending +
      stats.counts.processing +
      stats.counts.tee_verifying +
      stats.counts.minting
    : jobs.filter((j) => j.status !== "completed" && j.status !== "failed").length;
  const completedCount = stats
    ? stats.counts.completed
    : jobs.filter((j) => j.status === "completed").length;
  const failedCount = stats
    ? stats.counts.failed
    : jobs.filter((j) => j.status === "failed").length;
  const totalCount = stats ? stats.total : total;
  const successRateLabel = stats
    ? `${Math.round(stats.successRate * 100)}% success rate`
    : undefined;

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <section aria-label="Job statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Jobs"
          value={totalCount}
          icon={Activity}
          accentClass="text-primary"
          isLoading={statsLoading && jobsLoading}
        />
        <StatCard
          label="Completed"
          value={completedCount}
          subtitle={successRateLabel}
          icon={CheckCircle2}
          accentClass="text-green-600 dark:text-green-400"
          isLoading={statsLoading && jobsLoading}
        />
        <StatCard
          label="In Progress"
          value={activeCount}
          icon={Clock}
          accentClass="text-blue-600 dark:text-blue-400"
          isLoading={statsLoading && jobsLoading}
        />
        <StatCard
          label="Failed"
          value={failedCount}
          icon={XCircle}
          accentClass="text-red-600 dark:text-red-400"
          isLoading={statsLoading && jobsLoading}
        />
      </section>

      {/* Toolbar: Date-range selector, Status filter, View-mode switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.03]">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">
            Date range
            <select
              aria-label="Date range"
              value={datePreset}
              onChange={(e) => {
                setDatePreset(e.target.value as DateRangePreset);
                setPage(0);
              }}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-white/10 dark:bg-darkblue dark:text-white"
            >
              <option value="all">All time</option>
              <option value="24h">Last 24 hours</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="custom">Custom range</option>
            </select>
          </label>

          {datePreset === "custom" && (
            <>
              <label className="flex flex-col gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">
                From
                <input
                  type="date"
                  aria-label="Date from"
                  value={customFrom}
                  onChange={(e) => {
                    setCustomFrom(e.target.value);
                    setPage(0);
                  }}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-white/10 dark:bg-darkblue dark:text-white"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">
                To
                <input
                  type="date"
                  aria-label="Date to"
                  value={customTo}
                  onChange={(e) => {
                    setCustomTo(e.target.value);
                    setPage(0);
                  }}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-white/10 dark:bg-darkblue dark:text-white"
                />
              </label>
            </>
          )}

          <label className="flex flex-col gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">
            Status
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as VerificationJobStatus | "");
                setPage(0);
              }}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-white/10 dark:bg-darkblue dark:text-white"
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="tee_verifying">TEE Verifying</option>
              <option value="minting">Minting</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
            </select>
          </label>
        </div>

        <div className="flex items-center gap-3">
          <div
            role="group"
            aria-label="View mode"
            className="inline-flex overflow-hidden rounded-lg border border-gray-200 dark:border-white/10"
          >
            {VIEW_MODES.map(({ id, label, icon: Icon }) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleViewChange(id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary text-white"
                      : "text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/5"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className={BUTTON}
            disabled={jobsLoading}
            onClick={() => setReloadCount((c) => c + 1)}
          >
            <RefreshCw className={`h-4 w-4 ${jobsLoading ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {jobsError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300"
        >
          <span>{jobsError}</span>
          <button
            type="button"
            onClick={() => setReloadCount((c) => c + 1)}
            className={BUTTON}
          >
            Try again
          </button>
        </div>
      ) : viewMode === "list" ? (
        <JobListView jobs={jobs} isLoading={jobsLoading} />
      ) : viewMode === "grid" ? (
        <JobGridView
          jobs={jobs}
          isLoading={jobsLoading}
          retryingId={retryingId}
          onRetry={handleRetryJob}
        />
      ) : (
        <JobTableView
          jobs={jobs}
          isLoading={jobsLoading}
          retryingId={retryingId}
          onRetry={handleRetryJob}
        />
      )}

      {(pageCount > 1 || page > 0) && !jobsLoading && !jobsError && (
        <nav aria-label="Job pages" className="flex items-center justify-end gap-3 text-sm">
          <button
            type="button"
            className={BUTTON}
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Previous
          </button>
          <span className="text-gray-600 dark:text-gray-300">
            Page {page + 1} of {pageCount}
          </span>
          <button
            type="button"
            className={BUTTON}
            disabled={page + 1 >= pageCount}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
