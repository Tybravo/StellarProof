"use client";

import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import CopyToClipboard from "@/components/ui/CopyToClipboard";
import {
  SDK_ERROR_CODES,
  type ErrorCategory,
  type SdkErrorCodeDoc,
} from "@/lib/developerDocs";

export interface ErrorCodeReferenceProps {
  /** Error codes to display; defaults to the StellarProof SDK/API error catalog. */
  errors?: SdkErrorCodeDoc[];
}

const CATEGORIES: Array<"All" | ErrorCategory> = [
  "All",
  "Authentication",
  "Validation",
  "Verification",
  "Webhooks",
  "Network",
];

function statusBadgeClass(status: number): string {
  if (status >= 500) {
    return "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300";
  }
  if (status === 401 || status === 403) {
    return "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300";
  }
  return "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300";
}

/**
 * Searchable, filterable reference table of StellarProof SDK and API error codes
 * with HTTP status codes, descriptions, and remediation steps.
 */
export default function ErrorCodeReference({
  errors = SDK_ERROR_CODES,
}: ErrorCodeReferenceProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"All" | ErrorCategory>("All");

  const filteredErrors = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return errors.filter((item) => {
      if (category !== "All" && item.category !== category) {
        return false;
      }
      if (!normalized) return true;
      return (
        item.code.toLowerCase().includes(normalized) ||
        item.message.toLowerCase().includes(normalized) ||
        item.description.toLowerCase().includes(normalized) ||
        item.fix.toLowerCase().includes(normalized) ||
        String(item.httpStatus).includes(normalized)
      );
    });
  }, [errors, category, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search error code, HTTP status, or fix…"
            aria-label="Search SDK error codes"
            className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:border-white/10 dark:bg-white/[0.03] dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by error category">
          {CATEGORIES.map((item) => {
            const active = category === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                aria-pressed={active}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                  active
                    ? "bg-primary text-white"
                    : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-gray-300 dark:hover:bg-white/10"
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>

      {filteredErrors.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center dark:border-white/10 dark:bg-white/[0.03]">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
            No error codes match &ldquo;{query}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("All");
            }}
            className="mt-3 text-xs font-semibold text-primary hover:underline dark:text-primary-light"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-white/10 dark:bg-white/[0.03]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-gray-400">
                  <th className="px-4 py-3">Error Code</th>
                  <th className="px-4 py-3">HTTP</th>
                  <th className="px-4 py-3 hidden md:table-cell">Category</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Recommended Fix</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-white/10">
                {filteredErrors.map((err) => (
                  <tr
                    key={err.code}
                    className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                  >
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center gap-1.5">
                        <code className="rounded bg-gray-100 px-2 py-0.5 font-mono text-xs font-semibold text-gray-900 dark:bg-white/10 dark:text-white">
                          {err.code}
                        </code>
                        <CopyToClipboard value={err.code} label={err.code} />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 font-mono text-xs font-bold ${statusBadgeClass(err.httpStatus)}`}
                      >
                        {err.httpStatus}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3.5 align-top text-xs font-medium text-gray-600 md:table-cell dark:text-gray-300">
                      {err.category}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-gray-700 dark:text-gray-300">
                      <p className="font-medium text-gray-900 dark:text-white">
                        {err.message}
                      </p>
                      <p className="mt-1 text-gray-500 dark:text-gray-400">
                        {err.description}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-gray-600 dark:text-gray-300">
                      {err.fix}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
