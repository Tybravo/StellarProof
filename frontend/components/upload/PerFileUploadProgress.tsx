"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  FileImage,
  FileVideo,
  Loader2,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/utils/cn";
import type { BulkUploadItem, BulkUploadStatus } from "@/types/upload";

export interface PerFileUploadProgressProps {
  /** Upload item bound to client queue state. */
  item: BulkUploadItem;
  /** Cancel an in-progress or queued upload. */
  onCancel?: (id: string) => void;
  /** Retry a failed or canceled upload. */
  onRetry?: (id: string) => void;
  /** Remove an item from the queue. */
  onRemove?: (id: string) => void;
}

const BAR_COLORS: Record<BulkUploadStatus, string> = {
  queued: "bg-amber-500",
  uploading: "bg-primary",
  generating: "bg-primary animate-pulse",
  success: "bg-green-600",
  error: "bg-red-600",
  canceled: "bg-gray-400 dark:bg-gray-500",
};

const STATUS_LABELS: Record<BulkUploadStatus, string> = {
  queued: "Queued",
  uploading: "Uploading…",
  generating: "Generating CID…",
  success: "Uploaded",
  error: "Failed",
  canceled: "Canceled",
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function toPercent(progress: number): number {
  if (!Number.isFinite(progress)) return 0;
  return Math.round(Math.min(100, Math.max(0, progress)));
}

/**
 * Animated per-file upload progress bar bound to a `BulkUploadItem` client state.
 */
export default function PerFileUploadProgress({
  item,
  onCancel,
  onRetry,
  onRemove,
}: PerFileUploadProgressProps) {
  const prefersReducedMotion = useReducedMotion();
  const percent =
    item.status === "generating" || item.status === "success"
      ? 100
      : toPercent(item.progress);

  const MediaIcon = item.mediaKind === "video" ? FileVideo : FileImage;

  return (
    <div
      data-testid={`per-file-progress-${item.id}`}
      data-status={item.status}
      className="w-full space-y-2.5 rounded-xl border border-gray-200 bg-white p-4 transition-colors dark:border-white/10 dark:bg-white/[0.03]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <MediaIcon className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
              {item.name}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {formatBytes(item.size)} · {item.mediaKind.toUpperCase()}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
            {item.status === "uploading" ? `${percent}%` : STATUS_LABELS[item.status]}
          </span>

          {(item.status === "uploading" || item.status === "queued") && onCancel ? (
            <button
              type="button"
              onClick={() => onCancel(item.id)}
              aria-label={`Cancel ${item.name}`}
              className="rounded-md p-1 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}

          {(item.status === "error" || item.status === "canceled") && onRetry ? (
            <button
              type="button"
              onClick={() => onRetry(item.id)}
              aria-label={`Retry ${item.name}`}
              className="rounded-md p-1 text-primary transition-colors hover:bg-primary/10"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}

          {item.status !== "uploading" && item.status !== "generating" && onRemove ? (
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              aria-label={`Remove ${item.name}`}
              className="rounded-md p-1 text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-gray-400 dark:hover:bg-red-900/20 dark:hover:text-red-400"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Animated Progress Track */}
      <div
        role="progressbar"
        aria-label={`${item.name} upload progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-white/10"
      >
        <motion.div
          className={cn("h-full rounded-full", BAR_COLORS[item.status])}
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 220, damping: 28, mass: 0.6 }
          }
        />
      </div>

      {/* Live Status Details */}
      <div aria-live="polite" className="text-xs">
        {item.status === "queued" && (
          <p className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Waiting in upload queue
          </p>
        )}

        {item.status === "uploading" && (
          <p className="flex items-center gap-1.5 text-blue-700 dark:text-blue-300">
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
            Uploading media ({percent}%)
          </p>
        )}

        {item.status === "generating" && (
          <p className="flex items-center gap-1.5 text-blue-700 dark:text-blue-300">
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
            Generating IPFS CID…
          </p>
        )}

        {item.status === "success" && (
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-green-700 dark:text-green-400">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Upload complete
            </p>
            {item.cid ? (
              <code
                data-testid={`per-file-cid-${item.id}`}
                className="block break-all font-mono text-[11px] text-gray-600 dark:text-gray-300"
              >
                CID: {item.cid}
              </code>
            ) : null}
          </div>
        )}

        {item.status === "error" && (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-red-700 dark:text-red-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {item.error ?? "Upload failed"}
          </p>
        )}

        {item.status === "canceled" && (
          <p className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
            <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Upload canceled
          </p>
        )}
      </div>
    </div>
  );
}
