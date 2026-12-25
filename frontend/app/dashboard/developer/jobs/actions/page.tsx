import type { Metadata } from "next";
import { JobOperationsDashboard } from "@/components/developer/job-operations";

export const metadata: Metadata = {
  title: "Job Metrics & Actions - StellarProof",
  description:
    "View verification job metrics (total jobs, success rate, average processing time, failed count) and run batch-aware Retry, Cancel, Pause, and Resume actions.",
};

export default function DeveloperJobActionsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Job Metrics &amp; Actions
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Monitor verification job health and run confirmed batch actions on
          failed, queued, or active jobs.
        </p>
      </header>

      <JobOperationsDashboard />
    </div>
  );
}
