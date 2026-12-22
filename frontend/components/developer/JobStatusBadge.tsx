"use client";

import React from "react";
import { Ban, CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import { cn } from "@/utils/cn";
import type { AnyJobStatus, JobStatus } from "@/types/jobs";

export interface JobStatusBadgeProps {
  /** Job status from the API or client state. */
  status: AnyJobStatus | string;
  /** Visual size variant. */
  size?: "sm" | "md";
  /** Whether to render the leading status icon. */
  showIcon?: boolean;
  /** Optional additional classes. */
  className?: string;
}

interface StatusStyleConfig {
  label: string;
  className: string;
  dotClassName: string;
  Icon: React.ComponentType<{ className?: string }>;
  spin?: boolean;
}

const STATUS_CONFIG: Record<JobStatus, StatusStyleConfig> = {
  queued: {
    label: "Queued",
    className:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-900/25 dark:text-amber-300",
    dotClassName: "bg-amber-500",
    Icon: Clock,
  },
  processing: {
    label: "Processing",
    className:
      "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/30 dark:bg-blue-900/30 dark:text-blue-300",
    dotClassName: "bg-blue-500",
    Icon: Loader2,
    spin: true,
  },
  succeeded: {
    label: "Succeeded",
    className:
      "border-green-200 bg-green-50 text-green-800 dark:border-green-500/30 dark:bg-green-900/30 dark:text-green-400",
    dotClassName: "bg-green-500",
    Icon: CheckCircle2,
  },
  failed: {
    label: "Failed",
    className:
      "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-900/30 dark:text-red-400",
    dotClassName: "bg-red-500",
    Icon: XCircle,
  },
  canceled: {
    label: "Canceled",
    className:
      "border-gray-300 bg-gray-100 text-gray-700 dark:border-white/15 dark:bg-white/10 dark:text-gray-300",
    dotClassName: "bg-gray-500",
    Icon: Ban,
  },
};

/**
 * Maps API and backend verification lifecycle statuses into the five canonical
 * badge states: queued, processing, succeeded, failed, or canceled.
 */
export function normalizeJobStatus(status: AnyJobStatus | string): JobStatus {
  const normalized = status.trim().toLowerCase();
  switch (normalized) {
    case "queued":
    case "pending":
      return "queued";
    case "processing":
    case "running":
    case "tee_verifying":
    case "minting":
      return "processing";
    case "succeeded":
    case "completed":
      return "succeeded";
    case "failed":
      return "failed";
    case "canceled":
    case "cancelled":
      return "canceled";
    default:
      return "queued";
  }
}

/**
 * Reusable status badge for developer jobs with semantic colors and icons.
 */
export default function JobStatusBadge({
  status,
  size = "md",
  showIcon = true,
  className,
}: JobStatusBadgeProps) {
  const canonical = normalizeJobStatus(status);
  const config = STATUS_CONFIG[canonical];
  const { Icon } = config;

  return (
    <span
      data-status={canonical}
      aria-label={`Status: ${config.label}`}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border font-medium",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs",
        config.className,
        className,
      )}
    >
      {showIcon ? (
        <Icon
          className={cn("h-3.5 w-3.5 shrink-0", config.spin && "animate-spin")}
          aria-hidden="true"
        />
      ) : (
        <span
          className={cn("h-1.5 w-1.5 rounded-full shrink-0", config.dotClassName)}
          aria-hidden="true"
        />
      )}
      <span>{config.label}</span>
    </span>
  );
}
