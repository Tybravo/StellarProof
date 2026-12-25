"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, RotateCw } from "lucide-react";
import { TableSkeleton } from "@/components/ui/Skeleton";
import {
  formatDuration,
  getJobDurationMs,
  getJobErrorCount,
  getJobFilename,
  getJobId,
  shortenIdentifier,
  type VerificationJob,
} from "@/services/verificationJobsService";
import { JobStatusBadge } from "./JobStatusBadge";

export interface JobTableViewProps {
  jobs: VerificationJob[];
  isLoading?: boolean;
  retryingId?: string | null;
  onRetry?: (jobId: string) => void;
}

const COLUMNS = [
  "Job ID",
  "Filename",
  "Media CID",
  "Manifest CID",
  "Status",
  "Duration",
  "Errors",
  "Actions",
];

/**
 * Issue #959: Dense table displaying job ID, filename, media CID,
 * manifest CID, status, duration, error count, and actions.
 */
export default function JobTableView({
  jobs,
  isLoading = false,
  retryingId = null,
  onRetry,
}: JobTableViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (isLoading) return <TableSkeleton rows={5} />;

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

  async function handleCopyId(jobId: string) {
    try {
      await navigator.clipboard.writeText(jobId);
      setCopiedId(jobId);
      setTimeout(() => setCopiedId((prev) => (prev === jobId ? null : prev)), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts; ignore silently.
    }
  }

  return (
    <div
      className="overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-white/[0.03]"
      tabIndex={0}
      role="region"
      aria-label="API verification jobs table"
    >
      <table className="w-full text-left text-sm text-gray-700 dark:text-gray-300">
        <caption className="sr-only">API verification jobs</caption>
        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-white/5 dark:text-gray-400">
          <tr>
            {COLUMNS.map((col) => (
              <th key={col} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
          {jobs.map((job, idx) => {
            const jobId = getJobId(job);
            const filename = getJobFilename(job);
            const mediaCid = job.mediaCid ?? job.contentHash;
            const manifestCid = job.manifestCid ?? job.manifestHash;
            const duration = formatDuration(getJobDurationMs(job));
            const errorCount = getJobErrorCount(job);
            const canRetry = job.status === "failed" && Boolean(onRetry) && jobId !== "—";
            const isRetrying = retryingId === jobId;

            return (
              <tr
                key={jobId !== "—" ? jobId : `job-row-${idx}`}
                className="transition-colors hover:bg-gray-50 dark:hover:bg-white/[0.02]"
              >
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-900 dark:text-white" title={jobId}>
                  {shortenIdentifier(jobId, 8, 4)}
                </td>
                <td className="max-w-[200px] truncate px-4 py-3 font-medium text-gray-900 dark:text-white" title={filename}>
                  {filename}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-500 dark:text-gray-400" title={mediaCid}>
                  {shortenIdentifier(mediaCid, 8, 4)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-500 dark:text-gray-400" title={manifestCid ?? undefined}>
                  {shortenIdentifier(manifestCid, 8, 4)}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <JobStatusBadge status={job.status} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums text-gray-500 dark:text-gray-400">
                  {duration}
                </td>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                  {errorCount > 0 ? (
                    <span
                      title={job.errorMessage}
                      className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-900/30 dark:text-red-300"
                    >
                      {errorCount}
                    </span>
                  ) : (
                    <span className="text-gray-400 dark:text-gray-500">0</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <div className="flex items-center gap-2">
                    {jobId !== "—" && (
                      <button
                        type="button"
                        onClick={() => handleCopyId(jobId)}
                        aria-label={`Copy job ID ${jobId}`}
                        title="Copy job ID"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:border-primary hover:text-primary dark:border-white/10 dark:text-gray-300"
                      >
                        {copiedId === jobId ? (
                          <Check className="h-3.5 w-3.5 text-green-600" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    )}

                    {canRetry && (
                      <button
                        type="button"
                        disabled={isRetrying}
                        onClick={() => onRetry?.(jobId)}
                        aria-label={`Retry job ${jobId}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:border-primary hover:text-primary disabled:opacity-60 dark:border-white/10 dark:text-gray-200"
                      >
                        <RotateCw
                          className={`h-3.5 w-3.5 ${isRetrying ? "animate-spin" : ""}`}
                          aria-hidden="true"
                        />
                        Retry
                      </button>
                    )}

                    {job.certificateId && (
                      <Link
                        href={`/certificate/${encodeURIComponent(job.certificateId)}`}
                        aria-label={`View certificate ${job.certificateId}`}
                        title="View certificate"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:border-primary hover:text-primary dark:border-white/10 dark:text-gray-300"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
