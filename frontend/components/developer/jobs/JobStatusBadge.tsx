"use client";

import React from "react";
import { cn } from "@/utils/cn";
import type { VerificationJobStatus } from "@/services/verificationJobsService";

export const JOB_STATUS_META: Record<
  VerificationJobStatus,
  { label: string; badgeClass: string; barClass: string }
> = {
  pending: {
    label: "Pending",
    badgeClass:
      "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    barClass: "bg-yellow-500",
  },
  processing: {
    label: "Processing",
    badgeClass:
      "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
    barClass: "bg-blue-500",
  },
  tee_verifying: {
    label: "TEE Verifying",
    badgeClass:
      "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300",
    barClass: "bg-indigo-500",
  },
  minting: {
    label: "Minting",
    badgeClass:
      "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
    barClass: "bg-purple-500",
  },
  completed: {
    label: "Completed",
    badgeClass:
      "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
    barClass: "bg-green-500",
  },
  failed: {
    label: "Failed",
    badgeClass:
      "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
    barClass: "bg-red-500",
  },
};

export interface JobStatusBadgeProps {
  status: VerificationJobStatus;
  className?: string;
}

/** Consistent status pill across List, Grid, and Table job views. */
export function JobStatusBadge({ status, className }: JobStatusBadgeProps) {
  const meta = JOB_STATUS_META[status] ?? {
    label: status,
    badgeClass: "bg-gray-100 text-gray-800 dark:bg-white/10 dark:text-gray-300",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
        meta.badgeClass,
        className,
      )}
    >
      {meta.label}
    </span>
  );
}
