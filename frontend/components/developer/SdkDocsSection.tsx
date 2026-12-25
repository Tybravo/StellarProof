"use client";

import React, { useMemo, useState } from "react";
import CopyToClipboard from "@/components/ui/CopyToClipboard";

export type SdkLanguage = "curl" | "typescript" | "python";

export interface SdkTabItem {
  id: SdkLanguage;
  label: string;
  snippet: string;
}

export const SDK_TABS: readonly SdkTabItem[] = [
  {
    id: "curl",
    label: "cURL",
    snippet: `curl -X POST https://api.stellarproof.com/api/v1/verification/jobs \\
  -H "Authorization: Bearer <API_KEY>" \\
  -H "Content-Type: application/json" \\
  -d '{"contentHash":"0xabcdef1234567890","jobType":"spv"}'`,
  },
  {
    id: "typescript",
    label: "TypeScript",
    snippet: `import { StellarProofClient } from "@stellarproof/sdk";

const client = new StellarProofClient({ apiKey: process.env.STELLARPROOF_API_KEY! });
const job = await client.verification.createJob({
  contentHash: "0xabcdef1234567890",
  jobType: "spv",
});`,
  },
  {
    id: "python",
    label: "Python",
    snippet: `from stellarproof import StellarProofClient

client = StellarProofClient(api_key=os.environ["STELLARPROOF_API_KEY"])
job = client.verification.create_job(
    content_hash="0xabcdef1234567890",
    job_type="spv",
)`,
  },
];

export type PlaygroundEndpointId = "create_job" | "list_jobs" | "list_webhooks";

export interface PlaygroundRequestInput {
  baseUrl?: string;
  endpoint: PlaygroundEndpointId;
  apiKey: string;
  contentHash: string;
  statusFilter: string;
}

export interface FormattedPlaygroundRequest {
  method: "GET" | "POST";
  url: string;
  headers: Record<string, string>;
  body: Record<string, string> | null;
  curlCommand: string;
}

export function formatPlaygroundRequest({
  baseUrl = "https://api.stellarproof.com",
  endpoint,
  apiKey,
  contentHash,
  statusFilter,
}: PlaygroundRequestInput): FormattedPlaygroundRequest {
  const origin = baseUrl.replace(/\/$/, "");
  const token = apiKey.trim() || "<API_KEY>";
  const headers: Record<string, string> = {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
  };

  if (endpoint === "create_job") {
    const url = `${origin}/api/v1/verification/jobs`;
    const body = {
      contentHash: contentHash.trim() || "0xabcdef1234567890",
      jobType: "spv",
    };
    const jsonBody = JSON.stringify(body);
    return {
      method: "POST",
      url,
      headers: { ...headers, "Content-Type": "application/json" },
      body,
      curlCommand: `curl -X POST ${url} -H "Accept: application/json" -H "Authorization: Bearer ${token}" -H "Content-Type: application/json" -d '${jsonBody}'`,
    };
  }

  if (endpoint === "list_jobs") {
    const params = new URLSearchParams();
    if (statusFilter && statusFilter !== "all") {
      params.set("status", statusFilter);
    }
    const qs = params.toString();
    const url = qs ? `${origin}/api/v1/developer/jobs?${qs}` : `${origin}/api/v1/developer/jobs`;
    return {
      method: "GET",
      url,
      headers,
      body: null,
      curlCommand: `curl -X GET "${url}" -H "Accept: application/json" -H "Authorization: Bearer ${token}"`,
    };
  }

  const url = `${origin}/api/v1/developer/webhooks`;
  return {
    method: "GET",
    url,
    headers,
    body: null,
    curlCommand: `curl -X GET "${url}" -H "Accept: application/json" -H "Authorization: Bearer ${token}"`,
  };
}

export default function SdkDocsSection() {
  const [activeTab, setActiveTab] = useState<SdkLanguage>("curl");
  const [endpoint, setEndpoint] = useState<PlaygroundEndpointId>("create_job");
  const [apiKey, setApiKey] = useState("sp_live_example_key");
  const [contentHash, setContentHash] = useState("0xabcdef1234567890");
  const [statusFilter, setStatusFilter] = useState("all");

  const currentTab = SDK_TABS.find((t) => t.id === activeTab) ?? SDK_TABS[0];

  const formattedRequest = useMemo(
    () =>
      formatPlaygroundRequest({
        endpoint,
        apiKey,
        contentHash,
        statusFilter,
      }),
    [apiKey, contentHash, endpoint, statusFilter],
  );

  return (
    <section aria-label="SDK quickstart and request playground" className="mb-10 grid gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-darkblue">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">SDK Quickstart</h2>
          <CopyToClipboard value={currentTab.snippet} label={`${currentTab.label} snippet`} />
        </div>

        <div role="tablist" aria-label="SDK language" className="mb-3 flex gap-2 border-b border-gray-200 pb-2 dark:border-white/10">
          {SDK_TABS.map((tab) => {
            const selected = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={
                  selected
                    ? "rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white"
                    : "rounded-lg px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div role="tabpanel" aria-label={`${currentTab.label} code example`}>
          <pre
            data-testid="sdk-code-snippet"
            className="overflow-x-auto rounded-xl bg-gray-900 p-4 font-mono text-xs text-gray-100"
          >
            <code>{currentTab.snippet}</code>
          </pre>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-darkblue">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">Request Playground</h2>
          <CopyToClipboard value={formattedRequest.curlCommand} label="playground request" />
        </div>

        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="playground-endpoint" className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
              Endpoint
            </label>
            <select
              id="playground-endpoint"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value as PlaygroundEndpointId)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
            >
              <option value="create_job">POST /api/v1/verification/jobs</option>
              <option value="list_jobs">GET /api/v1/developer/jobs</option>
              <option value="list_webhooks">GET /api/v1/developer/webhooks</option>
            </select>
          </div>

          <div>
            <label htmlFor="playground-api-key" className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
              API Key
            </label>
            <input
              id="playground-api-key"
              type="text"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
          </div>

          {endpoint === "create_job" && (
            <div className="sm:col-span-2">
              <label htmlFor="playground-content-hash" className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                Content Hash
              </label>
              <input
                id="playground-content-hash"
                type="text"
                value={contentHash}
                onChange={(e) => setContentHash(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-mono text-xs text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
              />
            </div>
          )}

          {endpoint === "list_jobs" && (
            <div className="sm:col-span-2">
              <label htmlFor="playground-status-filter" className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                Status Query Param
              </label>
              <select
                id="playground-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
              >
                <option value="all">All</option>
                <option value="completed">completed</option>
                <option value="failed">failed</option>
                <option value="pending">pending</option>
              </select>
            </div>
          )}
        </div>

        <pre
          data-testid="playground-formatted-request"
          className="overflow-x-auto rounded-xl bg-gray-900 p-4 font-mono text-xs text-gray-100"
        >
          {JSON.stringify(
            {
              method: formattedRequest.method,
              url: formattedRequest.url,
              headers: formattedRequest.headers,
              ...(formattedRequest.body ? { body: formattedRequest.body } : {}),
            },
            null,
            2,
          )}
        </pre>
      </div>
    </section>
  );
}
