import Link from "next/link";
import { cn } from "@/utils/cn";

interface EmptyJobsProps {
  /** Set when filters are active: the message then offers to clear them. */
  onClearFilters?: () => void;
  ctaHref?: string;
  ctaLabel?: string;
  className?: string;
}

function JobsIllustration() {
  return (
    <svg
      viewBox="0 0 200 130"
      fill="none"
      aria-hidden="true"
      data-testid="empty-jobs-illustration"
      className="mb-6 h-auto w-48 text-gray-300 dark:text-white/20"
    >
      <rect x="42" y="8" width="116" height="30" rx="8" stroke="currentColor" strokeWidth="2" strokeDasharray="5 5" />
      <rect x="26" y="46" width="148" height="34" rx="8" className="fill-white dark:fill-white/5" stroke="currentColor" strokeWidth="2" />
      <circle cx="46" cy="63" r="7" className="fill-primary/20 stroke-primary" strokeWidth="2" />
      <path d="M64 58h58M64 68h36" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      <rect x="138" y="57" width="24" height="12" rx="6" className="fill-primary/20" />
      <rect x="42" y="88" width="116" height="30" rx="8" stroke="currentColor" strokeWidth="2" strokeDasharray="5 5" />
    </svg>
  );
}

const ACTION =
  "inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-semibold transition-colors";

/** Shown in place of the job list when there are no jobs, or none that match the filters. */
export default function EmptyJobs({
  onClearFilters,
  ctaHref = "/dashboard/developer/docs",
  ctaLabel = "Read the API docs",
  className,
}: EmptyJobsProps) {
  const filtered = onClearFilters !== undefined;
  return (
    <div
      role="status"
      data-testid="empty-jobs"
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-16 text-center",
        "border-gray-200 bg-gray-50/50 dark:border-white/10 dark:bg-white/[0.02]",
        className,
      )}
    >
      <JobsIllustration />
      <h3 className="mb-1 text-base font-semibold text-gray-900 dark:text-white">
        {filtered ? "No jobs match your filters" : "No verification jobs yet"}
      </h3>
      <p className="mb-6 max-w-sm text-sm text-gray-500 dark:text-gray-400">
        {filtered
          ? "Try a wider date range or another status."
          : "Jobs you submit through the API will appear here with their status and results."}
      </p>
      {filtered ? (
        <button
          type="button"
          onClick={onClearFilters}
          className={cn(
            ACTION,
            "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10",
          )}
        >
          Clear filters
        </button>
      ) : (
        <Link href={ctaHref} className={cn(ACTION, "bg-primary text-white hover:bg-primary-dark")}>
          {ctaLabel}
        </Link>
      )}
    </div>
  );
}
