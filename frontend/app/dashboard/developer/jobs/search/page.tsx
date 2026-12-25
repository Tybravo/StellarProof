import type { Metadata } from "next";
import { DeveloperJobsExplorer } from "@/components/developer/job-controls";

export const metadata: Metadata = {
  title: "Job Search & Filters - StellarProof",
  description:
    "Search verification jobs by ID or filename with 300ms debounce, filter by status, date range, and file type, and sort by created time, duration, or status.",
};

export default function DeveloperJobsSearchPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Developer Job Search &amp; Filters
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Search verification jobs by ID or filename, narrow results by status,
          date range, or file type, and sort by created time, duration, or status.
        </p>
      </header>

      <DeveloperJobsExplorer />
    </div>
  );
}
