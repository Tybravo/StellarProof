import type { Metadata } from "next";
import WebhookLogsTable from "@/components/developer/WebhookLogsTable";

export const metadata: Metadata = {
  title: "Webhook delivery logs - StellarProof",
};

export default function WebhookLogsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Webhook delivery logs</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          HTTP status codes and timestamps for each delivery to your endpoints.
        </p>
      </div>
      <WebhookLogsTable />
    </div>
  );
}
