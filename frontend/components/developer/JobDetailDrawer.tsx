"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  FileCode2,
  Hash,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import JobStatusBadge from "@/components/developer/JobStatusBadge";
import type { DeveloperJobDetail, JobTimelineEntry } from "@/types/jobs";

export interface JobDetailDrawerProps {
  /** Whether the slide-out drawer is open. */
  open: boolean;
  /** Called when the user closes the drawer via Escape, backdrop, or close button. */
  onClose: () => void;
  /** Full job payload to display. */
  job: DeveloperJobDetail | null;
  /** Loading state while fetching job details. */
  isLoading?: boolean;
  /** Error message if fetching job details failed. */
  error?: string | null;
  /** Retry callback when an error occurs. */
  onRetry?: () => void;
}

function formatTimestamp(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
}

function CopyValueButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in non-secure contexts
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy ${label}`}
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-gray-200 px-2 py-1 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-100 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/10"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-green-600 dark:text-green-400" aria-hidden="true" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" aria-hidden="true" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
}

function DetailField({
  label,
  value,
  mono = true,
  copyable = false,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
  copyable?: boolean;
}) {
  const display = value && value.trim().length > 0 ? value : "—";
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-gray-200 bg-gray-50/70 p-3 dark:border-white/10 dark:bg-white/[0.02]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</span>
        {copyable && value ? <CopyValueButton value={value} label={label} /> : null}
      </div>
      <span
        className={`break-all text-xs text-gray-900 dark:text-gray-100 ${mono ? "font-mono" : ""}`}
      >
        {display}
      </span>
    </div>
  );
}

function TimelineStep({ entry, index }: { entry: JobTimelineEntry; index: number }) {
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      <span
        className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-[11px] font-semibold text-primary"
        aria-hidden="true"
      >
        {index + 1}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <JobStatusBadge status={entry.stage} size="sm" />
            <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
              by {entry.actor}
            </span>
          </div>
          <time
            dateTime={entry.at}
            className="text-xs text-gray-500 dark:text-gray-400"
          >
            {formatTimestamp(entry.at)}
          </time>
        </div>
        {entry.message ? (
          <p className="text-xs text-gray-700 dark:text-gray-300">{entry.message}</p>
        ) : null}
        {entry.txHash ? (
          <p className="break-all font-mono text-[11px] text-gray-500 dark:text-gray-400">
            TX: {entry.txHash}
          </p>
        ) : null}
      </div>
    </li>
  );
}

function collectCids(job: DeveloperJobDetail): Array<{ label: string; value: string }> {
  const entries: Array<{ label: string; value: string }> = [];
  if (job.mediaCid) entries.push({ label: "Media CID", value: job.mediaCid });
  if (job.manifestCid) entries.push({ label: "Manifest CID", value: job.manifestCid });
  if (job.cids) {
    for (const [key, val] of Object.entries(job.cids)) {
      if (val && !entries.some((e) => e.value === val)) {
        entries.push({ label: `${key.charAt(0).toUpperCase()}${key.slice(1)} CID`, value: val });
      }
    }
  }
  return entries;
}

/**
 * Slide-out drawer panel displaying full job payload, CIDs, SPV state,
 * timestamps, and per-step timeline log.
 */
export default function JobDetailDrawer({
  open,
  onClose,
  job,
  isLoading = false,
  error = null,
  onRetry,
}: JobDetailDrawerProps) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const cids = job ? collectCids(job) : [];
  const timeline = job?.timeline ?? [];
  const spvVerified = job?.spvState?.verified;
  const spvStateLabel =
    job?.spvState?.state ??
    (spvVerified === true
      ? "Verified"
      : spvVerified === false
        ? "Unverified"
        : job?.teeAttestationHash
          ? "Attested"
          : "Pending");
  const formattedPayload = job ? JSON.stringify(job, null, 2) : "";

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          {/* Slide-out panel */}
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ x: prefersReducedMotion ? 0 : "100%" }}
            animate={{ x: 0 }}
            exit={{ x: prefersReducedMotion ? 0 : "100%" }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: "easeOut" }}
            className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-darkblue"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-6 py-4 dark:border-white/10">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2
                    id={titleId}
                    className="text-lg font-semibold text-gray-900 dark:text-white"
                  >
                    Job Details
                  </h2>
                  {job ? <JobStatusBadge status={job.status} /> : null}
                </div>
                {job ? (
                  <p className="truncate font-mono text-xs text-gray-500 dark:text-gray-400">
                    {job._id}
                  </p>
                ) : null}
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Close job details drawer"
                className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {isLoading ? (
                <div className="space-y-4" data-testid="job-drawer-loading">
                  <div className="h-16 animate-pulse rounded-xl bg-gray-100 dark:bg-white/5" />
                  <div className="h-28 animate-pulse rounded-xl bg-gray-100 dark:bg-white/5" />
                  <div className="h-40 animate-pulse rounded-xl bg-gray-100 dark:bg-white/5" />
                </div>
              ) : error ? (
                <div
                  role="alert"
                  className="flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300"
                >
                  <div className="flex items-center gap-2 font-medium">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                  {onRetry ? (
                    <button
                      type="button"
                      onClick={onRetry}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium hover:bg-red-100 dark:border-red-700 dark:hover:bg-red-900/40"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Retry
                    </button>
                  ) : null}
                </div>
              ) : !job ? (
                <p className="rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-500 dark:border-white/10 dark:text-gray-400">
                  Select a job to inspect its payload, CIDs, SPV state, and execution log.
                </p>
              ) : (
                <>
                  {job.errorMessage ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{job.errorMessage}</span>
                    </div>
                  ) : null}

                  {/* Timestamps */}
                  <section aria-label="Timestamps" className="space-y-2.5">
                    <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Timestamps
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <DetailField
                        label="Created At"
                        value={formatTimestamp(job.createdAt)}
                        mono={false}
                      />
                      <DetailField
                        label="Updated At"
                        value={formatTimestamp(job.updatedAt)}
                        mono={false}
                      />
                    </div>
                  </section>

                  {/* CIDs & Hashes */}
                  <section aria-label="CIDs and Content Hashes" className="space-y-2.5">
                    <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                      CIDs &amp; Hashes
                    </h3>
                    <div className="grid gap-3">
                      {cids.length > 0 ? (
                        cids.map((cid) => (
                          <DetailField
                            key={cid.label}
                            label={cid.label}
                            value={cid.value}
                            copyable
                          />
                        ))
                      ) : (
                        <DetailField label="CIDs" value="No CIDs recorded" mono={false} />
                      )}
                      <DetailField
                        label="Content Hash"
                        value={job.contentHash}
                        copyable
                      />
                      {job.manifestHash ? (
                        <DetailField
                          label="Manifest Hash"
                          value={job.manifestHash}
                          copyable
                        />
                      ) : null}
                    </div>
                  </section>

                  {/* SPV & Attestation State */}
                  <section aria-label="SPV State" className="space-y-2.5">
                    <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      SPV &amp; Attestation State
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <DetailField label="SPV State" value={spvStateLabel} mono={false} />
                      <DetailField
                        label="Certificate ID"
                        value={job.certificateId}
                        copyable={Boolean(job.certificateId)}
                      />
                      <DetailField
                        label="TEE Attestation Hash"
                        value={job.teeAttestationHash ?? job.spvState?.teeAttestationHash}
                        copyable={Boolean(job.teeAttestationHash ?? job.spvState?.teeAttestationHash)}
                      />
                      <DetailField
                        label="Stellar Transaction Hash"
                        value={job.stellarTransactionHash}
                        copyable={Boolean(job.stellarTransactionHash)}
                      />
                    </div>
                  </section>

                  {/* Per-step Log */}
                  <section aria-label="Per-step Log" className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Per-Step Log
                    </h3>
                    {timeline.length > 0 ? (
                      <ol className="rounded-xl border border-gray-200 bg-gray-50/50 p-4 dark:border-white/10 dark:bg-white/[0.02]">
                        {timeline.map((entry, index) => (
                          <TimelineStep
                            key={`${entry.stage}-${entry.at}-${index}`}
                            entry={entry}
                            index={index}
                          />
                        ))}
                      </ol>
                    ) : (
                      <p className="rounded-xl border border-gray-200 p-4 text-xs text-gray-500 dark:border-white/10 dark:text-gray-400">
                        No timeline steps recorded yet.
                      </p>
                    )}
                  </section>

                  {/* Full Job Payload */}
                  <section aria-label="Full Job Payload" className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                        <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Full Job Payload
                      </h3>
                      <CopyValueButton value={formattedPayload} label="full job payload" />
                    </div>
                    <pre
                      data-testid="job-raw-payload"
                      className="max-h-72 overflow-auto rounded-xl border border-gray-200 bg-gray-950 p-4 font-mono text-xs text-gray-100 dark:border-white/10"
                    >
                      {formattedPayload}
                    </pre>
                  </section>
                </>
              )}
            </div>
          </motion.aside>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
