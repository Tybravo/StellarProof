"use client";

import React, { useId, useMemo, useState } from "react";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/ui/Modal";
import {
  DEFAULT_CANCEL_REASON,
  executeBatchJobAction,
  getEligibleJobsForAction,
} from "@/services/jobOperationsService";
import type {
  ActionableJob,
  JobActionType,
  JobBatchActionResult,
} from "@/types/jobOperations";
import { cn } from "@/utils/cn";

export interface JobActionBarProps {
  /** Currently selected jobs from the list/table. */
  selectedJobs: ActionableJob[];
  /** Bearer JWT token used for backend API calls. */
  token: string | null;
  /** Job IDs currently paused (when pause/resume integration is enabled). */
  pausedIds?: ReadonlySet<string>;
  /** Clears the current selection. */
  onClearSelection: () => void;
  /** Called after a batch action finishes so parents can refresh/update state. */
  onActionComplete?: (result: JobBatchActionResult) => void;
  /** Optional handler for pausing a single job. */
  onPauseJob?: (jobId: string) => Promise<void> | void;
  /** Optional handler for resuming a single job. */
  onResumeJob?: (jobId: string) => Promise<void> | void;
  className?: string;
}

interface ActionMeta {
  label: string;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  buttonClass: string;
  confirmClass: string;
}

const ACTION_META: Record<JobActionType, ActionMeta> = {
  retry: {
    label: "Retry",
    title: "Confirm batch retry",
    description:
      "Failed jobs below will be resubmitted to the verification queue as new pending jobs.",
    confirmLabel: "Retry jobs",
    icon: RotateCcw,
    buttonClass:
      "border-primary/30 bg-primary/10 text-primary hover:bg-primary/20 dark:text-primary-light",
    confirmClass: "bg-primary text-white hover:bg-primary/90",
  },
  cancel: {
    label: "Cancel",
    title: "Confirm job cancellation",
    description:
      "Queued and in-progress jobs below will be transitioned to failed and stop processing.",
    confirmLabel: "Cancel jobs",
    destructive: true,
    icon: Ban,
    buttonClass:
      "border-red-300 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-700/70 dark:bg-red-900/20 dark:text-red-300 dark:hover:bg-red-900/35",
    confirmClass: "bg-red-600 text-white hover:bg-red-700",
  },
  pause: {
    label: "Pause",
    title: "Confirm pause",
    description:
      "Eligible queued or processing jobs will be paused until you resume them.",
    confirmLabel: "Pause jobs",
    icon: Pause,
    buttonClass:
      "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700/70 dark:bg-amber-900/20 dark:text-amber-300 dark:hover:bg-amber-900/35",
    confirmClass: "bg-amber-600 text-white hover:bg-amber-700",
  },
  resume: {
    label: "Resume",
    title: "Confirm resume",
    description: "Paused jobs below will be returned to active processing.",
    confirmLabel: "Resume jobs",
    icon: Play,
    buttonClass:
      "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700/70 dark:bg-emerald-900/20 dark:text-emerald-300 dark:hover:bg-emerald-900/35",
    confirmClass: "bg-emerald-600 text-white hover:bg-emerald-700",
  },
};

const ACTION_ORDER: JobActionType[] = ["retry", "cancel", "pause", "resume"];
const MAX_PREVIEW_IDS = 5;

function truncateId(id: string): string {
  if (id.length <= 14) return id;
  return `${id.slice(0, 8)}…${id.slice(-4)}`;
}

/**
 * Batch-aware action bar supporting Retry, Cancel, Pause, and Resume with
 * eligibility counts, accessible confirmation modals, optional cancellation
 * reason, and per-job outcome reporting.
 */
export function JobActionBar({
  selectedJobs,
  token,
  pausedIds,
  onClearSelection,
  onActionComplete,
  onPauseJob,
  onResumeJob,
  className,
}: JobActionBarProps) {
  const cancelReasonId = useId();
  const [pendingAction, setPendingAction] = useState<JobActionType | null>(null);
  const [cancelReason, setCancelReason] = useState(DEFAULT_CANCEL_REASON);
  const [isExecuting, setIsExecuting] = useState(false);
  const [lastResult, setLastResult] = useState<JobBatchActionResult | null>(null);

  const eligibleByAction = useMemo(
    () =>
      Object.fromEntries(
        ACTION_ORDER.map((action) => [
          action,
          getEligibleJobsForAction(selectedJobs, action, pausedIds),
        ]),
      ) as Record<JobActionType, ActionableJob[]>,
    [selectedJobs, pausedIds],
  );

  const modalMeta = pendingAction ? ACTION_META[pendingAction] : null;
  const modalTargets = pendingAction ? eligibleByAction[pendingAction] : [];
  const skippedCount = Math.max(0, selectedJobs.length - modalTargets.length);

  const handleOpenConfirm = (action: JobActionType) => {
    setLastResult(null);
    if (action === "cancel") {
      setCancelReason(DEFAULT_CANCEL_REASON);
    }
    setPendingAction(action);
  };

  const handleCloseModal = () => {
    if (isExecuting) return;
    setPendingAction(null);
  };

  const handleConfirm = async () => {
    if (!pendingAction || !token || modalTargets.length === 0) return;

    setIsExecuting(true);
    try {
      const result = await executeBatchJobAction({
        action: pendingAction,
        jobs: selectedJobs,
        token,
        cancelReason: pendingAction === "cancel" ? cancelReason : undefined,
        pausedIds,
        onPause: onPauseJob,
        onResume: onResumeJob,
      });
      setLastResult(result);
      setPendingAction(null);
      onActionComplete?.(result);
    } finally {
      setIsExecuting(false);
    }
  };

  if (selectedJobs.length === 0 && !lastResult) {
    return null;
  }

  return (
    <div className={cn("space-y-3", className)}>
      {selectedJobs.length > 0 && (
        <div
          role="region"
          aria-label="Selected job actions"
          className="flex flex-col gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-primary/30 dark:bg-primary/10"
        >
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-gray-900 dark:text-white">
              {selectedJobs.length} {selectedJobs.length === 1 ? "job" : "jobs"} selected
            </span>
            <button
              type="button"
              onClick={onClearSelection}
              disabled={isExecuting}
              className="text-xs font-medium text-gray-600 underline-offset-2 hover:underline disabled:opacity-50 dark:text-gray-300"
            >
              Clear selection
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ACTION_ORDER.map((action) => {
              const meta = ACTION_META[action];
              const Icon = meta.icon;
              const eligibleCount = eligibleByAction[action].length;
              const disabled = eligibleCount === 0 || isExecuting || !token;

              return (
                <button
                  key={action}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleOpenConfirm(action)}
                  aria-label={`${meta.label} (${eligibleCount} eligible)`}
                  title={
                    eligibleCount === 0
                      ? `No selected jobs are eligible to ${action}`
                      : `${meta.label} ${eligibleCount} eligible job${eligibleCount === 1 ? "" : "s"}`
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                    "disabled:cursor-not-allowed disabled:opacity-45",
                    meta.buttonClass,
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{meta.label}</span>
                  <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] leading-none dark:bg-white/15">
                    {eligibleCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {lastResult && (
        <div
          role={lastResult.failed.length > 0 ? "alert" : "status"}
          className={cn(
            "flex items-start justify-between gap-3 rounded-2xl border p-4 text-sm",
            lastResult.failed.length > 0
              ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/70 dark:bg-amber-900/20 dark:text-amber-200"
              : "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700/70 dark:bg-emerald-900/20 dark:text-emerald-200",
          )}
        >
          <div className="space-y-1">
            <p className="flex items-center gap-2 font-semibold">
              {lastResult.failed.length > 0 ? (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {ACTION_META[lastResult.action].label} summary:{" "}
                {lastResult.succeeded.length} succeeded
                {lastResult.failed.length > 0
                  ? `, ${lastResult.failed.length} failed`
                  : ""}
              </span>
            </p>
            {lastResult.failed.length > 0 && (
              <ul className="list-disc pl-6 text-xs">
                {lastResult.failed.slice(0, 5).map((item) => (
                  <li key={item.jobId}>
                    <span className="font-mono">{truncateId(item.jobId)}</span>:{" "}
                    {item.message}
                  </li>
                ))}
                {lastResult.failed.length > 5 && (
                  <li>…and {lastResult.failed.length - 5} more errors</li>
                )}
              </ul>
            )}
          </div>
          <button
            type="button"
            onClick={() => setLastResult(null)}
            aria-label="Dismiss action summary"
            className="rounded-lg p-1 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Confirmation Modal */}
      <Modal open={pendingAction !== null} onClose={handleCloseModal} size="md">
        {modalMeta && pendingAction && (
          <>
            <ModalHeader>
              <h2 className="text-base font-semibold text-white">
                {modalMeta.title}
              </h2>
            </ModalHeader>

            <ModalBody className="space-y-4 text-sm text-gray-200">
              <p>{modalMeta.description}</p>

              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                  Affected jobs ({modalTargets.length})
                </p>
                <ul className="mt-2 space-y-1 font-mono text-xs text-white">
                  {modalTargets.slice(0, MAX_PREVIEW_IDS).map((job) => (
                    <li key={job._id} className="flex items-center justify-between gap-2">
                      <span className="truncate">
                        {job.filename || job.fileName || truncateId(job._id)}
                      </span>
                      <span className="shrink-0 text-gray-400">{job.status}</span>
                    </li>
                  ))}
                  {modalTargets.length > MAX_PREVIEW_IDS && (
                    <li className="text-gray-400">
                      + {modalTargets.length - MAX_PREVIEW_IDS} more
                    </li>
                  )}
                </ul>
              </div>

              {skippedCount > 0 && (
                <p className="text-xs text-amber-300">
                  {skippedCount} selected{" "}
                  {skippedCount === 1 ? "job is" : "jobs are"} not eligible for{" "}
                  {pendingAction} and will be skipped.
                </p>
              )}

              {pendingAction === "cancel" && (
                <div className="space-y-1.5">
                  <label
                    htmlFor={cancelReasonId}
                    className="block text-xs font-medium text-gray-300"
                  >
                    Cancellation reason
                  </label>
                  <input
                    id={cancelReasonId}
                    type="text"
                    value={cancelReason}
                    onChange={(event) => setCancelReason(event.target.value)}
                    maxLength={240}
                    placeholder="Reason shown in job error details"
                    className="w-full rounded-xl border border-white/15 bg-black/25 px-3 py-2 text-sm text-white placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                  />
                </div>
              )}

              {(pendingAction === "pause" && !onPauseJob) ||
              (pendingAction === "resume" && !onResumeJob) ? (
                <p className="text-xs text-amber-300">
                  Note: The backend API does not currently expose a {pendingAction}{" "}
                  endpoint. Confirming will report an explicit error without
                  changing server state.
                </p>
              ) : null}
            </ModalBody>

            <ModalFooter>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={isExecuting}
                className="rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-gray-200 transition-colors hover:bg-white/10 disabled:opacity-50"
              >
                Keep as is
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isExecuting || modalTargets.length === 0}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60",
                  modalMeta.confirmClass,
                )}
              >
                {isExecuting && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                {isExecuting ? "Applying…" : modalMeta.confirmLabel}
              </button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </div>
  );
}

export default JobActionBar;
