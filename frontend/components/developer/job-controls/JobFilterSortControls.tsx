"use client";

import React, { useId, useState } from "react";
import {
  AlertCircle,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Calendar,
  Filter,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type {
  DeveloperJobStatus,
  JobFileTypeFilter,
  JobFilterState,
  JobSortField,
  JobSortState,
} from "@/types/developerJob";
import {
  DEFAULT_JOB_FILTERS,
  DEFAULT_JOB_SORT,
  JOB_FILE_TYPE_OPTIONS,
  JOB_SORT_OPTIONS,
  JOB_STATUS_OPTIONS,
  countActiveJobFilters,
  getFileTypeLabel,
  getStatusMeta,
  isDateRangeInvalid,
} from "@/utils/jobFilters";
import { cn } from "@/utils/cn";

export interface JobFilterSortControlsProps {
  filters: JobFilterState;
  sort: JobSortState;
  onFiltersChange: (next: JobFilterState) => void;
  onSortChange: (next: JobSortState) => void;
  /** Optional reset handler; defaults to clearing filters and restoring default sort. */
  onReset?: () => void;
  className?: string;
}

const DATE_PRESETS: { label: string; days: number }[] = [
  { label: "Last 24h", days: 1 },
  { label: "Last 7d", days: 7 },
  { label: "Last 30d", days: 30 },
];

function toDateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const CONTROL_BASE =
  "rounded-xl border border-gray-200 bg-white text-sm text-gray-800 transition-colors " +
  "dark:border-white/10 dark:bg-darkblue-dark dark:text-gray-100 " +
  "focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

function ActiveFilterChip({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 py-0.5 pl-2.5 pr-1 text-xs font-medium text-primary dark:text-primary-light">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove filter ${label}`}
        className="rounded-full p-0.5 hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <X className="h-3 w-3" aria-hidden="true" />
      </button>
    </span>
  );
}

/**
 * Filter and sort controls for developer verification jobs.
 *
 * Supports filtering by status, date range, and file type, and sorting by
 * created time, duration, or status (ascending or descending). Collapses
 * into a toggleable panel on small viewports.
 */
export function JobFilterSortControls({
  filters,
  sort,
  onFiltersChange,
  onSortChange,
  onReset,
  className,
}: JobFilterSortControlsProps) {
  const fromId = useId();
  const toId = useId();
  const fileTypeId = useId();
  const sortById = useId();
  const panelId = useId();

  const [mobileOpen, setMobileOpen] = useState(false);

  const activeCount = countActiveJobFilters(filters);
  const hasAnyActive =
    activeCount > 0 ||
    sort.sortBy !== DEFAULT_JOB_SORT.sortBy ||
    sort.sortOrder !== DEFAULT_JOB_SORT.sortOrder;
  const dateRangeInvalid = isDateRangeInvalid(filters.dateFrom, filters.dateTo);

  const handleToggleStatus = (status: DeveloperJobStatus) => {
    const exists = filters.statuses.includes(status);
    const nextStatuses = exists
      ? filters.statuses.filter((item) => item !== status)
      : [...filters.statuses, status];
    onFiltersChange({ ...filters, statuses: nextStatuses });
  };

  const handleAllStatuses = () => {
    onFiltersChange({ ...filters, statuses: [] });
  };

  const handleDatePreset = (days: number) => {
    const now = new Date();
    const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    onFiltersChange({
      ...filters,
      dateFrom: toDateInputValue(from),
      dateTo: toDateInputValue(now),
    });
  };

  const handleReset = () => {
    if (onReset) {
      onReset();
      return;
    }
    onFiltersChange({ ...DEFAULT_JOB_FILTERS });
    onSortChange({ ...DEFAULT_JOB_SORT });
  };

  const toggleSortOrder = () => {
    onSortChange({
      ...sort,
      sortOrder: sort.sortOrder === "asc" ? "desc" : "asc",
    });
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Top row: mobile filter toggle + file type + sort controls */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-expanded={mobileOpen}
          aria-controls={panelId}
          className={cn(
            CONTROL_BASE,
            "inline-flex items-center gap-2 px-3.5 py-2 font-medium md:hidden",
          )}
        >
          <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Filters</span>
          {activeCount > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-white">
              {activeCount}
            </span>
          )}
        </button>

        <div className="flex flex-1 flex-wrap items-end justify-end gap-3">
          {/* File type select */}
          <div className="flex min-w-[140px] flex-col gap-1">
            <label
              htmlFor={fileTypeId}
              className="text-xs font-medium text-gray-500 dark:text-gray-400"
            >
              File type
            </label>
            <select
              id={fileTypeId}
              value={filters.fileType}
              onChange={(event) =>
                onFiltersChange({
                  ...filters,
                  fileType: event.target.value as JobFileTypeFilter,
                })
              }
              className={cn(CONTROL_BASE, "px-3 py-2")}
            >
              {JOB_FILE_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sort field + direction toggle */}
          <div className="flex items-end gap-2">
            <div className="flex min-w-[140px] flex-col gap-1">
              <label
                htmlFor={sortById}
                className="text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                Sort by
              </label>
              <select
                id={sortById}
                value={sort.sortBy}
                onChange={(event) =>
                  onSortChange({
                    ...sort,
                    sortBy: event.target.value as JobSortField,
                  })
                }
                className={cn(CONTROL_BASE, "px-3 py-2")}
              >
                {JOB_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={toggleSortOrder}
              aria-label={`Sort direction: ${
                sort.sortOrder === "asc" ? "Ascending" : "Descending"
              }. Click to reverse.`}
              title={sort.sortOrder === "asc" ? "Ascending" : "Descending"}
              className={cn(
                CONTROL_BASE,
                "inline-flex h-[38px] items-center gap-1.5 px-3 font-medium hover:border-primary",
              )}
            >
              {sort.sortOrder === "asc" ? (
                <ArrowUpNarrowWide className="h-4 w-4 text-primary" aria-hidden="true" />
              ) : (
                <ArrowDownWideNarrow className="h-4 w-4 text-primary" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {sort.sortOrder === "asc" ? "Asc" : "Desc"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Expandable filter body (always shown on md+, toggleable on mobile) */}
      <div
        id={panelId}
        className={cn("space-y-4", mobileOpen ? "block" : "hidden md:block")}
      >
        {/* Status filter chips */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Status</span>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by job status">
            <button
              type="button"
              onClick={handleAllStatuses}
              aria-pressed={filters.statuses.length === 0}
              className={cn(
                "select-none rounded-full border px-3 py-1 text-xs font-medium transition-all",
                "border-gray-300 bg-gray-100 text-gray-700 dark:border-white/15 dark:bg-white/5 dark:text-gray-300",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                filters.statuses.length === 0
                  ? "opacity-100 ring-2 ring-primary ring-offset-1 ring-offset-white dark:ring-offset-darkblue"
                  : "opacity-65 hover:opacity-100",
              )}
            >
              All
            </button>
            {JOB_STATUS_OPTIONS.map((option) => {
              const selected = filters.statuses.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleToggleStatus(option.value)}
                  aria-pressed={selected}
                  className={cn(
                    "select-none rounded-full border px-3 py-1 text-xs font-medium transition-all",
                    option.chipClass,
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                    selected
                      ? "opacity-100 ring-2 ring-primary ring-offset-1 ring-offset-white dark:ring-offset-darkblue"
                      : "opacity-65 hover:opacity-100",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Date range + presets */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Date range
            </span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Date range presets">
              {DATE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleDatePreset(preset.days)}
                  className="rounded-lg border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-medium text-gray-600 transition-colors hover:border-primary hover:text-primary dark:border-white/10 dark:bg-white/5 dark:text-gray-300 dark:hover:border-primary dark:hover:text-primary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label
                htmlFor={fromId}
                className="text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                From date
              </label>
              <div className="relative">
                <Calendar
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400"
                  aria-hidden="true"
                />
                <input
                  id={fromId}
                  type="date"
                  value={filters.dateFrom}
                  max={filters.dateTo || undefined}
                  aria-invalid={dateRangeInvalid || undefined}
                  onChange={(event) =>
                    onFiltersChange({ ...filters, dateFrom: event.target.value })
                  }
                  className={cn(CONTROL_BASE, "w-full py-2 pl-9 pr-3 text-xs")}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor={toId}
                className="text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                To date
              </label>
              <div className="relative">
                <Calendar
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400"
                  aria-hidden="true"
                />
                <input
                  id={toId}
                  type="date"
                  value={filters.dateTo}
                  min={filters.dateFrom || undefined}
                  aria-invalid={dateRangeInvalid || undefined}
                  onChange={(event) =>
                    onFiltersChange({ ...filters, dateTo: event.target.value })
                  }
                  className={cn(CONTROL_BASE, "w-full py-2 pl-9 pr-3 text-xs")}
                />
              </div>
            </div>
          </div>

          {dateRangeInvalid && (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Start date must be on or before the end date.
            </p>
          )}
        </div>
      </div>

      {/* Active filters & reset row */}
      {hasAnyActive && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 dark:border-white/10">
          <div className="flex flex-wrap gap-1.5">
            {filters.search.trim() && (
              <ActiveFilterChip
                label={`Search: "${filters.search.trim()}"`}
                onRemove={() => onFiltersChange({ ...filters, search: "" })}
              />
            )}
            {filters.statuses.map((status) => (
              <ActiveFilterChip
                key={status}
                label={getStatusMeta(status).label}
                onRemove={() => handleToggleStatus(status)}
              />
            ))}
            {filters.fileType !== "all" && (
              <ActiveFilterChip
                label={getFileTypeLabel(filters.fileType)}
                onRemove={() => onFiltersChange({ ...filters, fileType: "all" })}
              />
            )}
            {filters.dateFrom && (
              <ActiveFilterChip
                label={`From ${filters.dateFrom}`}
                onRemove={() => onFiltersChange({ ...filters, dateFrom: "" })}
              />
            )}
            {filters.dateTo && (
              <ActiveFilterChip
                label={`To ${filters.dateTo}`}
                onRemove={() => onFiltersChange({ ...filters, dateTo: "" })}
              />
            )}
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary transition-colors hover:text-primary-dark dark:text-primary-light dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-md px-1.5 py-0.5"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}

export default JobFilterSortControls;
