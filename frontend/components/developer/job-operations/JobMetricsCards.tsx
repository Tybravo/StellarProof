"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import {
  fetchJobMetrics,
  formatDurationMs,
} from "@/services/jobOperationsService";
import type {
  JobMetricsPeriodDays,
  JobMetricsSummary,
} from "@/types/jobOperations";
import { cn } from "@/utils/cn";

export interface JobMetricsCardsProps {
  /** External refresh counter incremented by a parent when jobs change. */
  refreshKey?: number;
  /** Default lookback window in days. */
  defaultPeriodDays?: JobMetricsPeriodDays;
  /** Optional externally supplied metrics (skips internal API fetch). */
  metrics?: JobMetricsSummary | null;
  className?: string;
}

const PERIOD_OPTIONS: { value: JobMetricsPeriodDays; label: string }[] = [
  { value: 7, label: "7d" },
  { value: 30, label: "30d" },
  { value: 90, label: "90d" },
];

const CARD_BASE =
  "rounded-2xl border border-gray-200 bg-white p-5 transition-colors " +
  "dark:border-white/10 dark:bg-darkblue/60";

function getSuccessRateTone(rate: number, hasTerminalJobs: boolean): string {
  if (!hasTerminalJobs) {
    return "text-gray-600 dark:text-gray-300";
  }
  if (rate >= 90) return "text-emerald-600 dark:text-emerald-400";
  if (rate >= 70) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

function MetricSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      role="status"
      aria-label="Loading job metrics"
    >
      {[1, 2, 3, 4].map((index) => (
        <div key={index} className={cn(CARD_BASE, "animate-pulse space-y-3")}>
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-24 rounded bg-gray-200 dark:bg-white/10" />
            <div className="h-9 w-9 rounded-xl bg-gray-200 dark:bg-white/10" />
          </div>
          <div className="h-8 w-20 rounded bg-gray-200 dark:bg-white/10" />
          <div className="h-3 w-32 rounded bg-gray-200 dark:bg-white/10" />
        </div>
      ))}
    </div>
  );
}

/**
 * Displays the four developer job summary metric cards fetched from the API:
 * Total Jobs, Success Rate, Avg Processing Time, and Failed Count.
 */
export function JobMetricsCards({
  refreshKey = 0,
  defaultPeriodDays = 30,
  metrics: controlledMetrics,
  className,
}: JobMetricsCardsProps) {
  const { token } = useAuth();
  const isControlled = controlledMetrics !== undefined;

  const [periodDays, setPeriodDays] =
    useState<JobMetricsPeriodDays>(defaultPeriodDays);
  const [manualReload, setManualReload] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    state: "ready" | "error";
    data?: JobMetricsSummary;
    message?: string;
  } | null>(null);

  const requestKey = `${token ?? ""}:${periodDays}:${refreshKey}:${manualReload}`;

  useEffect(() => {
    if (isControlled || !token) return;

    const controller = new AbortController();
    fetchJobMetrics({ token, periodDays, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({ key: requestKey, state: "ready", data });
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error
            ? err.message
            : "Unable to load job metrics right now.";
        setResult({ key: requestKey, state: "error", message });
      });

    return () => controller.abort();
  }, [isControlled, token, periodDays, requestKey]);

  const currentMetrics = isControlled
    ? controlledMetrics
    : result?.key === requestKey && result.state === "ready"
      ? result.data ?? null
      : null;

  const errorMessage =
    !isControlled && result?.key === requestKey && result.state === "error"
      ? result.message ?? "Unable to load job metrics."
      : null;

  const isLoading =
    !isControlled && Boolean(token) && result?.key !== requestKey;

  if (!isControlled && !token) {
    return (
      <p
        role="status"
        className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500 dark:border-white/10 dark:bg-darkblue/40 dark:text-gray-400"
      >
        Sign in to view job metrics.
      </p>
    );
  }

  const totalJobs = currentMetrics?.totalJobs ?? 0;
  const failedCount = currentMetrics?.failedCount ?? 0;
  const succeededCount = currentMetrics?.succeededCount ?? 0;
  const hasTerminalJobs = succeededCount + failedCount > 0;
  const successRate = currentMetrics?.successRate ?? 0;
  const failedPct =
    totalJobs > 0 ? `${((failedCount / totalJobs) * 100).toFixed(1)}% of total` : "0% of total";

  return (
    <section
      aria-label="Job metrics summary"
      className={cn("space-y-4", className)}
    >
      {!isControlled && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-1 dark:border-white/10 dark:bg-white/[0.04]"
            role="group"
            aria-label="Metrics time range"
          >
            {PERIOD_OPTIONS.map((option) => {
              const active = periodDays === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPeriodDays(option.value)}
                  aria-pressed={active}
                  className={cn(
                    "rounded-lg px-3 py-1 text-xs font-semibold transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                    active
                      ? "bg-primary text-white shadow-sm"
                      : "text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setManualReload((tick) => tick + 1)}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-darkblue/60 dark:text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", isLoading && "animate-spin")}
              aria-hidden="true"
            />
            Refresh metrics
          </button>
        </div>
      )}

      {errorMessage ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800/70 dark:bg-red-900/20 dark:text-red-300"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {errorMessage}
          </span>
          <button
            type="button"
            onClick={() => setManualReload((tick) => tick + 1)}
            className="rounded-lg border border-red-300 px-3 py-1 text-xs font-semibold hover:bg-red-100 dark:border-red-700 dark:hover:bg-red-900/40"
          >
            Try again
          </button>
        </div>
      ) : isLoading || !currentMetrics ? (
        <MetricSkeleton />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Total Jobs */}
          <article className={CARD_BASE} data-testid="metric-card-total">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Total jobs
              </p>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary dark:text-primary-light">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-gray-900 dark:text-white">
              {totalJobs.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {currentMetrics.runningCount} active · {currentMetrics.queuedCount} queued
            </p>
          </article>

          {/* Success Rate */}
          <article className={CARD_BASE} data-testid="metric-card-success-rate">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Success rate
              </p>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p
              className={cn(
                "mt-3 text-3xl font-bold tabular-nums",
                getSuccessRateTone(successRate, hasTerminalJobs),
              )}
            >
              {hasTerminalJobs ? `${successRate.toFixed(1)}%` : "—"}
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {hasTerminalJobs
                ? `${succeededCount.toLocaleString()} succeeded`
                : "No completed jobs yet"}
            </p>
          </article>

          {/* Avg Processing Time */}
          <article className={CARD_BASE} data-testid="metric-card-avg-time">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Avg processing time
              </p>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-gray-900 dark:text-white">
              {formatDurationMs(currentMetrics.avgProcessingTimeMs)}
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {currentMetrics.avgProcessingTimeMs === null
                ? "Insufficient timing data"
                : currentMetrics.processingTimeSampleCount > 0
                  ? `Across ${currentMetrics.processingTimeSampleCount} recent jobs`
                  : "Reported by API"}
            </p>
          </article>

          {/* Failed Count */}
          <article className={CARD_BASE} data-testid="metric-card-failed">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Failed count
              </p>
              <span
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-xl",
                  failedCount > 0
                    ? "bg-red-500/10 text-red-600 dark:text-red-400"
                    : "bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-400",
                )}
              >
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p
              className={cn(
                "mt-3 text-3xl font-bold tabular-nums",
                failedCount > 0
                  ? "text-red-600 dark:text-red-400"
                  : "text-gray-900 dark:text-white",
              )}
            >
              {failedCount.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {failedPct}
            </p>
          </article>
        </div>
      )}
    </section>
  );
}

export default JobMetricsCards;
