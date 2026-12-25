"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { cn } from "@/utils/cn";
import { JOB_SEARCH_DEBOUNCE_MS } from "@/utils/jobFilters";

export interface JobSearchInputProps {
  /** Committed (debounced) search value controlled by the parent. */
  value: string;
  /** Called after `debounceMs` once the user pauses typing, or immediately on clear/submit. */
  onDebouncedChange: (value: string) => void;
  /** Debounce delay in milliseconds. Defaults to 300ms. */
  debounceMs?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Accessible job search input with a 300ms debounce.
 *
 * Matches jobs by job ID or filename (with hash/request ID fallback in
 * `filterJobs`). Pressing Enter flushes immediately; Escape or the clear
 * button resets immediately without waiting for the debounce delay.
 */
export function JobSearchInput({
  value,
  onDebouncedChange,
  debounceMs = JOB_SEARCH_DEBOUNCE_MS,
  placeholder = "Search by job ID or filename…",
  disabled = false,
  className,
}: JobSearchInputProps) {
  const inputId = useId();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDebouncedChangeRef = useRef(onDebouncedChange);

  useEffect(() => {
    onDebouncedChangeRef.current = onDebouncedChange;
  }, [onDebouncedChange]);

  const [inputValue, setInputValue] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  const [isPending, setIsPending] = useState(false);

  // Sync external resets (e.g. "Clear all") using render-time adjustment.
  if (value !== prevValue) {
    setPrevValue(value);
    setInputValue(value);
    setIsPending(false);
  }

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Cancel any pending timer when the parent pushes a new value or unmounts.
  useEffect(() => {
    clearTimer();
  }, [value, clearTimer]);

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  const commitImmediately = useCallback(
    (next: string) => {
      clearTimer();
      setIsPending(false);
      onDebouncedChangeRef.current(next);
    },
    [clearTimer],
  );

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    setInputValue(next);
    clearTimer();

    if (next === value) {
      setIsPending(false);
      return;
    }

    setIsPending(true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setIsPending(false);
      onDebouncedChangeRef.current(next);
    }, debounceMs);
  };

  const handleClear = () => {
    setInputValue("");
    commitImmediately("");
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape" && (inputValue || value)) {
      event.preventDefault();
      handleClear();
    } else if (event.key === "Enter") {
      event.preventDefault();
      commitImmediately(inputValue);
    }
  };

  return (
    <div role="search" aria-label="Search jobs" className={cn("relative w-full", className)}>
      <label htmlFor={inputId} className="sr-only">
        Search jobs by ID or filename
      </label>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
        aria-hidden="true"
      />
      <input
        id={inputId}
        type="search"
        value={inputValue}
        disabled={disabled}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        className={cn(
          "w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-10 text-sm text-gray-900",
          "placeholder:text-gray-400 dark:border-white/10 dark:bg-darkblue-dark dark:text-white dark:placeholder:text-gray-500",
          "transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          "disabled:cursor-not-allowed disabled:opacity-60",
        )}
      />

      <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center">
        {isPending ? (
          <Loader2
            data-testid="job-search-pending"
            className="h-4 w-4 animate-spin text-primary"
            aria-label="Searching jobs"
          />
        ) : inputValue ? (
          <button
            type="button"
            onClick={handleClear}
            disabled={disabled}
            aria-label="Clear job search"
            className={cn(
              "inline-flex h-6 w-6 items-center justify-center rounded-md text-gray-400 transition-colors",
              "hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/10 dark:hover:text-white",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
            )}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <span className="sr-only" aria-live="polite">
        {isPending
          ? "Updating search filter…"
          : value
            ? `Filtering jobs by ${value}`
            : ""}
      </span>
    </div>
  );
}

export default JobSearchInput;
