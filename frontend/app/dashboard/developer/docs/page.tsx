/**
 * Interactive Developer Docs Browser
 * Combines the Endpoint API Reference Table (#984), SDK Error Code Reference
 * (#986), "No API Key" Gate State for SDK Sections (#987), Expandable Code
 * Blocks (#988), and the live OpenAPI/Swagger spec viewer (#652).
 */
"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Code2,
  FileJson,
  Loader2,
  Table2,
} from "lucide-react";
import Header from "../../../../components/Header";
import EndpointReferenceTable from "@/components/developer/EndpointReferenceTable";
import ErrorCodeReference from "@/components/developer/ErrorCodeReference";
import ApiKeyGate from "@/components/developer/ApiKeyGate";
import ExpandableCodeBlock from "@/components/developer/ExpandableCodeBlock";
import { SDK_SAMPLES } from "@/lib/developerDocs";

import InstallCommand from "./InstallCommand";
import { loadOpenApiDocument, type OpenApiDocument } from "./openapi";

function LoadingReference() {
  return (
    <p role="status" className="flex items-center gap-2 py-6 text-sm text-gray-600 dark:text-gray-400">
      <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
      Loading API specification…
    </p>
  );
}

const SwaggerReference = dynamic(() => import("./SwaggerReference"), {
  ssr: false,
  loading: LoadingReference,
});

type ReferenceState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; spec: OpenApiDocument };

type DocsTab = "endpoints" | "sdk" | "errors" | "openapi";

const TABS: Array<{
  id: DocsTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "endpoints", label: "Endpoint Reference", icon: Table2 },
  { id: "sdk", label: "SDK Samples", icon: Code2 },
  { id: "errors", label: "Error Codes", icon: AlertTriangle },
  { id: "openapi", label: "OpenAPI Explorer", icon: FileJson },
];

export default function DeveloperApiDocsPage() {
  const [activeTab, setActiveTab] = useState<DocsTab>("endpoints");
  const [referenceState, setReferenceState] = useState<ReferenceState>({ status: "idle" });

  useEffect(() => {
    if (activeTab !== "openapi" || referenceState.status !== "idle") return;
    let cancelled = false;
    const controller = new AbortController();
    loadOpenApiDocument(controller.signal)
      .then((spec) => {
        if (!cancelled) setReferenceState({ status: "ready", spec });
      })
      .catch((error) => {
        if (!cancelled) {
          setReferenceState({
            status: "error",
            message: error instanceof Error ? error.message : "The API specification could not be loaded.",
          });
        }
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeTab, referenceState.status]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#020617] font-sans">
      <Header />

      <main id="main-content" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary dark:bg-primary/20 dark:text-primary-light">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Developer Documentation</span>
            </div>
            <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-gray-900 dark:text-white">
              API &amp; SDK Reference
            </h1>
            <p className="mt-2 max-w-2xl text-base text-gray-500 dark:text-gray-400">
              Explore StellarProof REST endpoints, runnable SDK snippets, error codes, and the live OpenAPI specification.
            </p>
          </div>

          <Link
            href="/dashboard/developer/docs/errors"
            className="inline-flex items-center gap-2 self-start rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-gray-200 dark:hover:bg-white/10"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Open Error Reference Page</span>
          </Link>
        </div>

        <div
          role="tablist"
          aria-label="Developer documentation sections"
          className="mb-6 flex flex-wrap gap-2 border-b border-gray-200 pb-3 dark:border-white/10"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                  selected
                    ? "bg-primary text-white shadow-button-glow"
                    : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50 dark:bg-white/[0.03] dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/10"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === "endpoints" && (
          <section aria-label="Endpoint API Reference">
            <EndpointReferenceTable />
          </section>
        )}

        {activeTab === "sdk" && (
          <section aria-label="SDK Code Samples" className="space-y-6">
            <InstallCommand />
            <ApiKeyGate>
              <div className="space-y-6">
                {SDK_SAMPLES.map((sample) => (
                  <div
                    key={sample.id}
                    className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 dark:border-white/10 dark:bg-white/[0.03]"
                  >
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                      {sample.title}
                    </h2>
                    <p className="mt-1 mb-4 text-sm text-gray-500 dark:text-gray-400">
                      {sample.description}
                    </p>
                    <ExpandableCodeBlock
                      code={sample.code}
                      language={sample.language}
                      title={sample.title}
                    />
                  </div>
                ))}
              </div>
            </ApiKeyGate>
          </section>
        )}

        {activeTab === "errors" && (
          <section aria-label="SDK Error Code Reference">
            <ErrorCodeReference />
          </section>
        )}

        {activeTab === "openapi" && (
          <section aria-label="Interactive OpenAPI Specification">
            {(referenceState.status === "idle" || referenceState.status === "loading") && (
              <div className="flex items-center justify-center gap-2 py-24 text-gray-500 dark:text-gray-400">
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden />
                <span className="text-sm">Loading API specification…</span>
              </div>
            )}

            {referenceState.status === "error" && (
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4">
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden />
                <div>
                  <p className="text-sm font-medium text-amber-700 dark:text-amber-300">
                    {referenceState.message}
                  </p>
                  <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                    Make sure the backend is running locally, or set NEXT_PUBLIC_API_URL to point at a reachable
                    StellarProof API instance.
                  </p>
                </div>
              </div>
            )}

            {referenceState.status === "ready" && (
              <div className="rounded-2xl border border-gray-200 dark:border-white/10 bg-white overflow-hidden">
                <SwaggerReference spec={referenceState.spec} />
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
