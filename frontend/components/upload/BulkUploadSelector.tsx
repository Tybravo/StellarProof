"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import { AlertTriangle, Trash2, Upload, X } from "lucide-react";
import PerFileUploadProgress, {
  formatBytes,
} from "@/components/upload/PerFileUploadProgress";
import { cn } from "@/utils/cn";
import type {
  BulkUploadItem,
  BulkUploadResult,
  RejectedUploadFile,
  UploadMediaKind,
} from "@/types/upload";

export const DEFAULT_MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB
export const DEFAULT_MAX_FILES = 20;

const ACCEPTED_MEDIA_TYPES: Record<string, string[]> = {
  "image/*": [".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp"],
  "video/*": [".mp4", ".webm", ".mov", ".avi", ".mkv"],
};

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp"]);
const VIDEO_EXTENSIONS = new Set([".mp4", ".webm", ".mov", ".avi", ".mkv"]);

export type UploadFileHandler = (
  file: File,
  helpers: {
    onProgress: (percent: number) => void;
    signal: AbortSignal;
  },
) => Promise<BulkUploadResult>;

export interface BulkUploadSelectorProps {
  /** Maximum size per file in bytes. Defaults to 100 MB. */
  maxFileSizeBytes?: number;
  /** Maximum number of files allowed in the queue. Defaults to 20. */
  maxFiles?: number;
  /** Upload handler invoked for each queued file. */
  onUploadFile?: UploadFileHandler;
  /** Optional callback whenever the queue changes. */
  onQueueChange?: (items: BulkUploadItem[]) => void;
}

function getFileExtension(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot >= 0 ? filename.slice(dot).toLowerCase() : "";
}

export function detectMediaKind(file: File): UploadMediaKind | null {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  const ext = getFileExtension(file.name);
  if (IMAGE_EXTENSIONS.has(ext)) return "image";
  if (VIDEO_EXTENSIONS.has(ext)) return "video";
  return null;
}

function makeItemId(file: File): string {
  return `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`;
}

function isDuplicateFile(existing: BulkUploadItem[], candidate: File): boolean {
  return existing.some(
    (item) =>
      item.name === candidate.name &&
      item.size === candidate.size &&
      item.file.lastModified === candidate.lastModified,
  );
}

/**
 * Drag-and-drop multi-file selector accepting images and videos with
 * per-file validation, queuing, and animated per-file progress tracking.
 */
export default function BulkUploadSelector({
  maxFileSizeBytes = DEFAULT_MAX_FILE_SIZE_BYTES,
  maxFiles = DEFAULT_MAX_FILES,
  onUploadFile,
  onQueueChange,
}: BulkUploadSelectorProps) {
  const [queue, setQueue] = useState<BulkUploadItem[]>([]);
  const [rejected, setRejected] = useState<RejectedUploadFile[]>([]);
  const [isUploadingBatch, setIsUploadingBatch] = useState(false);

  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const queueRef = useRef<BulkUploadItem[]>(queue);

  useEffect(() => {
    queueRef.current = queue;
    onQueueChange?.(queue);
  }, [queue, onQueueChange]);
  useEffect(() => {
    const controllers = controllersRef.current;
    return () => {
      for (const controller of controllers.values()) {
        controller.abort();
      }
      for (const item of queueRef.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const validateAndQueueFiles = useCallback(
    (accepted: File[], dropzoneRejections: FileRejection[]) => {
      const nextRejected: RejectedUploadFile[] = [];

      for (const rej of dropzoneRejections) {
        const message = rej.errors.map((e) => e.message).join("; ") || "File rejected";
        nextRejected.push({
          id: makeItemId(rej.file),
          name: rej.file.name,
          size: rej.file.size,
          reason: message,
        });
      }

      const currentQueue = queueRef.current;
      const toAdd: BulkUploadItem[] = [];

      for (const file of accepted) {
        const mediaKind = detectMediaKind(file);
        if (!mediaKind) {
          nextRejected.push({
            id: makeItemId(file),
            name: file.name,
            size: file.size,
            reason: "Unsupported file type. Only images and videos are allowed.",
          });
          continue;
        }

        if (file.size <= 0) {
          nextRejected.push({
            id: makeItemId(file),
            name: file.name,
            size: file.size,
            reason: "File is empty.",
          });
          continue;
        }

        if (file.size > maxFileSizeBytes) {
          nextRejected.push({
            id: makeItemId(file),
            name: file.name,
            size: file.size,
            reason: `File exceeds maximum size of ${formatBytes(maxFileSizeBytes)}.`,
          });
          continue;
        }

        if (isDuplicateFile(currentQueue, file) || isDuplicateFile(toAdd, file)) {
          nextRejected.push({
            id: makeItemId(file),
            name: file.name,
            size: file.size,
            reason: "Duplicate file already in queue.",
          });
          continue;
        }

        if (currentQueue.length + toAdd.length >= maxFiles) {
          nextRejected.push({
            id: makeItemId(file),
            name: file.name,
            size: file.size,
            reason: `Queue limit of ${maxFiles} files reached.`,
          });
          continue;
        }

        const previewUrl =
          mediaKind === "image" && typeof URL.createObjectURL === "function"
            ? URL.createObjectURL(file)
            : undefined;

        toAdd.push({
          id: makeItemId(file),
          file,
          name: file.name,
          size: file.size,
          mimeType: file.type,
          mediaKind,
          previewUrl,
          status: "queued",
          progress: 0,
          addedAt: new Date().toISOString(),
        });
      }

      if (toAdd.length > 0) {
        setQueue((prev) => [...prev, ...toAdd]);
      }
      if (nextRejected.length > 0) {
        setRejected((prev) => [...nextRejected, ...prev]);
      }
    },
    [maxFileSizeBytes, maxFiles],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: validateAndQueueFiles,
    accept: ACCEPTED_MEDIA_TYPES,
    multiple: true,
    validator: undefined,
  });

  const updateItem = useCallback((id: string, patch: Partial<BulkUploadItem>) => {
    setQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }, []);

  const uploadSingleItem = useCallback(
    async (item: BulkUploadItem) => {
      if (!onUploadFile) {
        updateItem(item.id, {
          status: "error",
          error: "No upload handler configured.",
        });
        return;
      }

      const controller = new AbortController();
      controllersRef.current.set(item.id, controller);
      updateItem(item.id, { status: "uploading", progress: 0, error: undefined });

      try {
        const result = await onUploadFile(item.file, {
          signal: controller.signal,
          onProgress: (percent) => {
            if (!controller.signal.aborted) {
              updateItem(item.id, {
                status: percent >= 100 ? "generating" : "uploading",
                progress: percent,
              });
            }
          },
        });

        if (controller.signal.aborted) {
          updateItem(item.id, { status: "canceled" });
          return;
        }

        if (result.success) {
          updateItem(item.id, {
            status: "success",
            progress: 100,
            cid: result.cid,
          });
        } else {
          updateItem(item.id, {
            status: "error",
            error: result.error ?? "Upload failed",
          });
        }
      } catch (err) {
        if (controller.signal.aborted) {
          updateItem(item.id, { status: "canceled" });
        } else {
          updateItem(item.id, {
            status: "error",
            error: err instanceof Error ? err.message : "Upload failed",
          });
        }
      } finally {
        controllersRef.current.delete(item.id);
      }
    },
    [onUploadFile, updateItem],
  );

  const handleStartUpload = useCallback(async () => {
    const queuedItems = queueRef.current.filter((item) => item.status === "queued");
    if (queuedItems.length === 0) return;

    setIsUploadingBatch(true);
    try {
      for (const item of queuedItems) {
        const latest = queueRef.current.find((entry) => entry.id === item.id);
        if (!latest || latest.status !== "queued") continue;
        await uploadSingleItem(latest);
      }
    } finally {
      setIsUploadingBatch(false);
    }
  }, [uploadSingleItem]);

  const handleCancelItem = useCallback(
    (id: string) => {
      const controller = controllersRef.current.get(id);
      if (controller) {
        controller.abort();
      }
      updateItem(id, { status: "canceled" });
    },
    [updateItem],
  );

  const handleRetryItem = useCallback(
    (id: string) => {
      updateItem(id, { status: "queued", progress: 0, error: undefined });
    },
    [updateItem],
  );

  const handleRemoveItem = useCallback((id: string) => {
    const controller = controllersRef.current.get(id);
    if (controller) {
      controller.abort();
      controllersRef.current.delete(id);
    }
    setQueue((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  }, []);

  const handleClearCompleted = useCallback(() => {
    setQueue((prev) => {
      for (const item of prev) {
        if (item.status === "success" && item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      }
      return prev.filter((item) => item.status !== "success");
    });
  }, []);

  const stats = useMemo(() => {
    let queued = 0;
    let active = 0;
    let succeeded = 0;
    let failed = 0;
    for (const item of queue) {
      if (item.status === "queued") queued += 1;
      else if (item.status === "uploading" || item.status === "generating") active += 1;
      else if (item.status === "success") succeeded += 1;
      else if (item.status === "error") failed += 1;
    }
    return { queued, active, succeeded, failed };
  }, [queue]);

  return (
    <div className="space-y-6">
      {/* Drag-and-drop Zone */}
      <div
        {...getRootProps()}
        data-testid="bulk-upload-dropzone"
        className={cn(
          "relative flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-10 text-center transition-all",
          isDragActive
            ? "scale-[1.01] border-primary bg-primary/10"
            : "border-gray-300 bg-white hover:border-primary/60 hover:bg-primary/5 dark:border-white/15 dark:bg-white/[0.02]",
        )}
      >
        <input {...getInputProps()} aria-label="Select multiple images or videos" />
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Upload className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-gray-900 dark:text-white">
            {isDragActive
              ? "Drop your media files here…"
              : "Drag & drop images or videos here, or click to browse"}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Supports PNG, JPG, GIF, WebP, SVG, MP4, WebM, MOV · Max{" "}
            {formatBytes(maxFileSizeBytes)} per file · Up to {maxFiles} files
          </p>
        </div>
      </div>

      {/* Validation Errors */}
      {rejected.length > 0 ? (
        <div
          role="alert"
          data-testid="bulk-upload-rejections"
          className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-900/20 dark:text-amber-200"
        >
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {rejected.length} {rejected.length === 1 ? "file" : "files"} skipped
            </span>
            <button
              type="button"
              onClick={() => setRejected([])}
              aria-label="Dismiss validation warnings"
              className="rounded p-0.5 hover:bg-amber-200/50 dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <ul className="space-y-1 pl-5 list-disc">
            {rejected.map((rej) => (
              <li key={rej.id}>
                <span className="font-medium">{rej.name}</span>: {rej.reason}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Queue Controls & Summary */}
      {queue.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]">
            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 dark:text-gray-300">
              <span>
                <strong className="text-gray-900 dark:text-white">{queue.length}</strong> in queue
              </span>
              {stats.queued > 0 ? <span>· {stats.queued} pending</span> : null}
              {stats.active > 0 ? <span>· {stats.active} uploading</span> : null}
              {stats.succeeded > 0 ? (
                <span className="text-green-700 dark:text-green-400">
                  · {stats.succeeded} completed
                </span>
              ) : null}
              {stats.failed > 0 ? (
                <span className="text-red-700 dark:text-red-400">
                  · {stats.failed} failed
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {stats.succeeded > 0 ? (
                <button
                  type="button"
                  onClick={handleClearCompleted}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/5"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear completed
                </button>
              ) : null}

              <button
                type="button"
                disabled={stats.queued === 0 || isUploadingBatch}
                onClick={handleStartUpload}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {isUploadingBatch
                  ? "Uploading…"
                  : `Upload ${stats.queued} ${stats.queued === 1 ? "file" : "files"}`}
              </button>
            </div>
          </div>

          <div className="space-y-3" data-testid="bulk-upload-queue">
            {queue.map((item) => (
              <PerFileUploadProgress
                key={item.id}
                item={item}
                onCancel={handleCancelItem}
                onRetry={handleRetryItem}
                onRemove={handleRemoveItem}
              />
            ))}
          </div>
        </div>
      ) : (
        <p
          role="status"
          className="rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-500 dark:border-white/10 dark:text-gray-400"
        >
          No files queued yet. Drop images or videos above to begin.
        </p>
      )}
    </div>
  );
}
