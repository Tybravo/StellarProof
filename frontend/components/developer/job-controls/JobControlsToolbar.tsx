"use client";

import React from "react";
import type { JobFilterState, JobSortState } from "@/types/developerJob";
import { JOB_SEARCH_DEBOUNCE_MS } from "@/utils/jobFilters";
import { cn } from "@/utils/cn";
import { JobSearchInput } from "./JobSearchInput";
import { JobFilterSortControls } from "./JobFilterSortControls";

export interface JobControlsToolbarProps {
  filters: JobFilterState;
  sort: JobSortState;
  onFiltersChange: (next: JobFilterState) => void;
  onSortChange: (next: JobSortState) => void;
  onReset?: () => void;
  debounceMs?: number;
  resultCount?: number;
  totalCount?: number;
  className?: string;
}

/**
 * Combined toolbar integrating the debounced job search input (#965) with
 * status, date range, file type filters and sort controls (#964).
 */
export function JobControlsToolbar({
  filters,
  sort,
  onFiltersChange,
  onSortChange,
  onReset,
  debounceMs = JOB_SEARCH_DEBOUNCE_MS,
  resultCount,
  totalCount,
  className,
}: JobControlsToolbarProps) {
  const handleSearchChange = (search: string) => {
    onFiltersChange({ ...filters, search });
  };

  return (
    <section
      aria-label="Job search, filter, and sort controls"
      className={cn(
        "space-y-4 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-darkblue/60",
        className,
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <JobSearchInput
          value={filters.search}
          onDebouncedChange={handleSearchChange}
          debounceMs={debounceMs}
          className="sm:max-w-md"
        />

        {typeof resultCount === "number" && (
          <p
            aria-live="polite"
            className="shrink-0 text-xs font-medium text-gray-500 dark:text-gray-400"
          >
            {typeof totalCount === "number" && totalCount !== resultCount
              ? `Showing ${resultCount} of ${totalCount} jobs`
              : `${resultCount} ${resultCount === 1 ? "job" : "jobs"}`}
          </p>
        )}
      </div>

      <JobFilterSortControls
        filters={filters}
        sort={sort}
        onFiltersChange={onFiltersChange}
        onSortChange={onSortChange}
        onReset={onReset}
      />
    </section>
  );
}

export default JobControlsToolbar;
