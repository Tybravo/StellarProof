import type { Metadata } from "next";
import ApiJobsDashboard from "@/components/developer/jobs/ApiJobsDashboard";

export const metadata: Metadata = {
  title: "API Verification Jobs - StellarProof",
};

export default function DeveloperJobsPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          API Verification Jobs
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Monitor bulk verification jobs, file progress, CIDs, and execution status across your API integrations.
        </p>
      </div>
      <ApiJobsDashboard />
    </div>
  );
}
