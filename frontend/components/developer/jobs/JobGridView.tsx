"use client";

import React from "react";
import { RotateCw } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  getJobFilename,
  getJobId,
  getJobProgress,
  shortenIdentifier,
  type VerificationJob,
} from "@/services/verificationJobsService";
import { JobStatusBadge } from "./JobStatusBadge";
import { JobThumbnail } from "./JobThumbnail";
import { JobProgressBar, JobTimestamp } from "./JobProgressBar";

export interface JobGridViewProps {
  jobs: VerificationJob[];
  isLoading?: boolean;
  retryingId?: string | null;
  onRetry?: (jobId: string) => void;
}

function GridSkeleton() {
  return (
    <div
      aria-label="Loading jobs grid"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: 6 }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.03]"
        >
          <Skeleton className="mb-4 h-36 w-full rounded-xl" />
          <Skeleton className="mb-2 h-4 w-2/3" />
          <Skeleton className="mb-4 h-3 w-1/2" />
          <Skeleton className="h-2 w-full rounded-full" />
        </div>
      ))}
    </div>
  );
}

/**
 * Issue #958: Visual card grid showing each uploaded file with individual
 * progress bars.
 */
export default function JobGridView({
  jobs,
  isLoading = false,
  retryingId = null,
  onRetry,
}: JobGridViewProps) {
  if (isLoading) return <GridSkeleton />;

  if (jobs.length === 0) {
    return (
      <p
        role="status"
        className="rounded-xl border border-gray-200 p-8 text-center text-sm text-gray-500 dark:border-white/10 dark:text-gray-400"
      >
        No verification jobs found for the selected criteria.
      </p>
    );
  }

  return (
    <div
      aria-label="API verification jobs grid"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {jobs.map((job, idx) => {
        const jobId = getJobId(job);
        const filename = getJobFilename(job);
        const progress = getJobProgress(job);
        const canRetry = job.status === "failed" && Boolean(onRetry) && jobId !== "—";
        const isRetrying = retryingId === jobId;

        return (
          <article
            key={jobId !== "—" ? jobId : `job-card-${idx}`}
            className="flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white transition-colors hover:border-primary/40 dark:border-white/10 dark:bg-white/[0.03]"
          >
            <div className="relative p-4 pb-0">
              <JobThumbnail job={job} className="h-36 w-full rounded-xl" />
              <div className="absolute top-6 right-6">
                <JobStatusBadge status={job.status} />
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-3 p-4">
              <div className="min-w-0">
                <h3
                  className="truncate text-sm font-semibold text-gray-900 dark:text-white"
                  title={filename}
                >
                  {filename}
                </h3>
                <p
                  className="truncate font-mono text-xs text-gray-500 dark:text-gray-400"
                  title={jobId}
                >
                  {shortenIdentifier(jobId, 10, 6)}
                </p>
              </div>

              <JobProgressBar
                progress={progress}
                status={job.status}
                label={`Progress for ${filename}`}
              />

              {job.errorMessage && (
                <p
                  className="line-clamp-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-700 dark:bg-red-900/20 dark:text-red-300"
                  title={job.errorMessage}
                >
                  {job.errorMessage}
                </p>
              )}

              <div className="mt-auto flex items-center justify-between border-t border-gray-100 pt-3 text-xs text-gray-500 dark:border-white/5 dark:text-gray-400">
                <JobTimestamp value={job.createdAt} />
                {canRetry && (
                  <button
                    type="button"
                    disabled={isRetrying}
                    onClick={() => onRetry?.(jobId)}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 font-medium text-gray-700 hover:border-primary hover:text-primary disabled:opacity-60 dark:border-white/10 dark:text-gray-200"
                  >
                    <RotateCw
                      className={`h-3.5 w-3.5 ${isRetrying ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    Retry
                  </button>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
