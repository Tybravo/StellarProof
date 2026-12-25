"use client";

import React, { useState } from "react";
import { FileCheck2, FileImage, Film } from "lucide-react";
import { cn } from "@/utils/cn";
import type { VerificationJob } from "@/services/verificationJobsService";
import { getJobFilename } from "@/services/verificationJobsService";

export interface JobThumbnailProps {
  job: VerificationJob;
  className?: string;
}

/**
 * Renders a job's file thumbnail when available, falling back to a media-type
 * icon when no URL is present or image loading fails.
 */
export function JobThumbnail({ job, className }: JobThumbnailProps) {
  const [failed, setFailed] = useState(false);
  const filename = getJobFilename(job);
  const isVideo =
    job.mimeType?.startsWith("video/") || /\.(mp4|mov|webm|mkv)$/i.test(filename);
  const isImage =
    job.mimeType?.startsWith("image/") || /\.(png|jpe?g|webp|gif|svg)$/i.test(filename);

  if (job.thumbnailUrl && !failed) {
    return (
      <div
        className={cn(
          "relative overflow-hidden rounded-lg border border-gray-200 bg-gray-100 dark:border-white/10 dark:bg-white/5",
          className,
        )}
      >
        {/* Native img avoids next/image remotePatterns restrictions for arbitrary user-submitted URLs */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={job.thumbnailUrl}
          alt={filename}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const Icon = isVideo ? Film : isImage ? FileImage : FileCheck2;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex items-center justify-center rounded-lg border border-gray-200 bg-gray-100 text-gray-500 dark:border-white/10 dark:bg-white/5 dark:text-gray-400",
        className,
      )}
    >
      <Icon className="h-5 w-5" />
    </div>
  );
}
