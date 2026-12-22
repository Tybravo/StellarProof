"use client";

import React from "react";
import { cn } from "@/utils/cn";
import { JOB_STATUS_META } from "./JobStatusBadge";
import type { VerificationJobStatus } from "@/services/verificationJobsService";

export interface JobProgressBarProps {
  progress: number;
  status: VerificationJobStatus;
  label?: string;
  className?: string;
}

/** Accessible linear progress bar colored by job status. */
export function JobProgressBar({
  progress,
  status,
  label = "Verification progress",
  className,
}: JobProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(progress)));
  const barClass = JOB_STATUS_META[status]?.barClass ?? "bg-primary";

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10"
      >
        <div
          className={cn("h-full rounded-full transition-all duration-300", barClass)}
          style={{ width: `${clamped}%` }}
        />
      </div>
      <span className="w-10 text-right text-xs font-medium tabular-nums text-gray-600 dark:text-gray-300">
        {clamped}%
      </span>
    </div>
  );
}

/** Formatted timestamp with valid semantic <time> element. */
export function JobTimestamp({ value }: { value?: string | null }) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return <span className="text-gray-400 dark:text-gray-500">—</span>;
  }
  return <time dateTime={date.toISOString()}>{date.toLocaleString()}</time>;
}
