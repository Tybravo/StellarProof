"use client";

import React from "react";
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

export interface JobListViewProps {
  jobs: VerificationJob[];
  isLoading?: boolean;
}

function ListSkeleton() {
  return (
    <div
      aria-label="Loading jobs list"
      className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-white/[0.03]"
    >
      {Array.from({ length: 5 }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-4 px-4 py-3">
          <Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-2 w-28 rounded-full" />
          <Skeleton className="h-4 w-28" />
        </div>
      ))}
    </div>
  );
}

/**
 * Issue #957: Compact list rows showing job ID, file thumbnail,
 * status badge, progress %, and created time.
 */
export default function JobListView({ jobs, isLoading = false }: JobListViewProps) {
  if (isLoading) return <ListSkeleton />;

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
    <ul
      aria-label="API verification jobs list"
      className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-white/[0.03]"
    >
      {jobs.map((job, idx) => {
        const jobId = getJobId(job);
        const filename = getJobFilename(job);
        const progress = getJobProgress(job);

        return (
          <li
            key={jobId !== "—" ? jobId : `job-${idx}`}
            className="flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-gray-50 dark:hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-center gap-3 sm:flex-1">
              <JobThumbnail job={job} className="h-10 w-10 shrink-0" />
              <div className="min-w-0">
                <p
                  className="truncate font-mono text-sm font-medium text-gray-900 dark:text-white"
                  title={jobId}
                >
                  {shortenIdentifier(jobId, 10, 6)}
                </p>
                <p
                  className="truncate text-xs text-gray-500 dark:text-gray-400"
                  title={filename}
                >
                  {filename}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:justify-end">
              <JobStatusBadge status={job.status} />

              <div className="w-32 shrink-0">
                <JobProgressBar
                  progress={progress}
                  status={job.status}
                  label={`Progress for ${filename}`}
                />
              </div>

              <div className="min-w-[140px] text-right text-xs text-gray-500 dark:text-gray-400">
                <JobTimestamp value={job.createdAt} />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
