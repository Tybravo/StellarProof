"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import ErrorCodeReference from "@/components/developer/ErrorCodeReference";

/**
 * Dedicated SDK Error Code Reference Page (`/dashboard/developer/docs/errors`).
 */
export default function SdkErrorCodesPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/dashboard/developer/docs"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline dark:text-primary-light"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Developer Docs</span>
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
            <AlertTriangle className="h-6 w-6 text-primary" aria-hidden="true" />
            <span>SDK Error Code Reference</span>
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Searchable catalog of StellarProof API and SDK error codes, HTTP statuses, and recommended fixes.
          </p>
        </div>
      </div>

      <ErrorCodeReference />
    </div>
  );
}
