"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Lock, Search } from "lucide-react";
import {
  API_ENDPOINTS,
  type ApiEndpointDoc,
  type HttpMethod,
} from "@/lib/developerDocs";
import ExpandableCodeBlock from "@/components/developer/ExpandableCodeBlock";

export interface EndpointReferenceTableProps {
  /** Endpoints to render; defaults to the built-in StellarProof API catalog. */
  endpoints?: ApiEndpointDoc[];
}

const METHOD_BADGE: Record<HttpMethod, string> = {
  GET: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  POST: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  PUT: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  PATCH: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300",
  DELETE: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
};

const METHOD_FILTERS: Array<"ALL" | HttpMethod> = ["ALL", "GET", "POST", "PUT", "PATCH", "DELETE"];

/**
 * Interactive per-endpoint API reference table displaying HTTP methods,
 * parameters, authentication requirements, and sample request/response bodies.
 */
export default function EndpointReferenceTable({
  endpoints = API_ENDPOINTS,
}: EndpointReferenceTableProps) {
  const [query, setQuery] = useState("");
  const [methodFilter, setMethodFilter] = useState<"ALL" | HttpMethod>("ALL");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() =>
    endpoints[0] ? { [endpoints[0].id]: true } : {},
  );

  const filteredEndpoints = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return endpoints.filter((endpoint) => {
      if (methodFilter !== "ALL" && endpoint.method !== methodFilter) {
        return false;
      }
      if (!normalized) return true;
      return (
        endpoint.path.toLowerCase().includes(normalized) ||
        endpoint.summary.toLowerCase().includes(normalized) ||
        endpoint.category.toLowerCase().includes(normalized)
      );
    });
  }, [endpoints, methodFilter, query]);

  function toggleRow(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter endpoints by path, category, or summary…"
            aria-label="Filter API endpoints"
            className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:border-white/10 dark:bg-white/[0.03] dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by HTTP method">
          {METHOD_FILTERS.map((method) => {
            const active = methodFilter === method;
            return (
              <button
                key={method}
                type="button"
                onClick={() => setMethodFilter(method)}
                aria-pressed={active}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                  active
                    ? "bg-primary text-white"
                    : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-gray-300 dark:hover:bg-white/10"
                }`}
              >
                {method}
              </button>
            );
          })}
        </div>
      </div>

      {filteredEndpoints.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center dark:border-white/10 dark:bg-white/[0.03]">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
            No endpoints match your filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setMethodFilter("ALL");
            }}
            className="mt-3 text-xs font-semibold text-primary hover:underline dark:text-primary-light"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-white/10 dark:bg-white/[0.03]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-gray-400">
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Endpoint</th>
                  <th className="px-4 py-3 hidden md:table-cell">Category</th>
                  <th className="px-4 py-3 hidden sm:table-cell">Auth</th>
                  <th className="px-4 py-3">Summary</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-white/10">
                {filteredEndpoints.map((endpoint) => {
                  const isExpanded = Boolean(expandedIds[endpoint.id]);
                  return (
                    <React.Fragment key={endpoint.id}>
                      <tr className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]">
                        <td className="px-4 py-3.5 align-top">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 font-mono text-xs font-bold ${METHOD_BADGE[endpoint.method]}`}
                          >
                            {endpoint.method}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 align-top font-mono text-xs font-medium text-gray-900 dark:text-white">
                          {endpoint.path}
                        </td>
                        <td className="hidden px-4 py-3.5 align-top text-xs text-gray-600 md:table-cell dark:text-gray-300">
                          {endpoint.category}
                        </td>
                        <td className="hidden px-4 py-3.5 align-top sm:table-cell">
                          <span className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700 dark:bg-white/10 dark:text-gray-200">
                            {endpoint.auth !== "Public" && (
                              <Lock className="h-3 w-3" aria-hidden="true" />
                            )}
                            {endpoint.auth}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 align-top text-xs text-gray-600 dark:text-gray-300">
                          {endpoint.summary}
                        </td>
                        <td className="px-4 py-3.5 align-top text-right">
                          <button
                            type="button"
                            onClick={() => toggleRow(endpoint.id)}
                            aria-expanded={isExpanded}
                            aria-controls={`endpoint-details-${endpoint.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:border-white/10 dark:text-gray-200 dark:hover:bg-white/10"
                          >
                            {isExpanded ? (
                              <>
                                <span>Hide</span>
                                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                              </>
                            ) : (
                              <>
                                <span>Inspect</span>
                                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </>
                            )}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr id={`endpoint-details-${endpoint.id}`}>
                          <td
                            colSpan={6}
                            className="bg-gray-50/70 px-4 py-5 dark:bg-white/[0.015]"
                          >
                            <div className="space-y-5">
                              <div>
                                <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                  Parameters
                                </h4>
                                {endpoint.params.length === 0 ? (
                                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                                    This endpoint does not require any parameters.
                                  </p>
                                ) : (
                                  <div className="mt-2 overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-white/[0.02]">
                                    <table className="w-full border-collapse text-left text-xs">
                                      <thead>
                                        <tr className="border-b border-gray-200 text-gray-500 dark:border-white/10 dark:text-gray-400">
                                          <th className="px-3 py-2 font-semibold">Name</th>
                                          <th className="px-3 py-2 font-semibold">In</th>
                                          <th className="px-3 py-2 font-semibold">Type</th>
                                          <th className="px-3 py-2 font-semibold">Required</th>
                                          <th className="px-3 py-2 font-semibold">Description</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-gray-200 dark:divide-white/10">
                                        {endpoint.params.map((param) => (
                                          <tr key={`${endpoint.id}-${param.in}-${param.name}`}>
                                            <td className="px-3 py-2 font-mono font-semibold text-gray-900 dark:text-white">
                                              {param.name}
                                            </td>
                                            <td className="px-3 py-2 text-gray-500 dark:text-gray-400">
                                              {param.in}
                                            </td>
                                            <td className="px-3 py-2 font-mono text-gray-600 dark:text-gray-300">
                                              {param.type}
                                            </td>
                                            <td className="px-3 py-2">
                                              {param.required ? (
                                                <span className="rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-900/40 dark:text-red-300">
                                                  required
                                                </span>
                                              ) : (
                                                <span className="text-gray-400">optional</span>
                                              )}
                                            </td>
                                            <td className="px-3 py-2 text-gray-600 dark:text-gray-300">
                                              {param.description}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>

                              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                                {endpoint.sampleRequest && (
                                  <div>
                                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                      Sample Request Body
                                    </h4>
                                    <ExpandableCodeBlock
                                      code={endpoint.sampleRequest}
                                      language="json"
                                      title="Request"
                                    />
                                  </div>
                                )}
                                <div className={endpoint.sampleRequest ? "" : "lg:col-span-2"}>
                                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                    Sample Response Body
                                  </h4>
                                  <ExpandableCodeBlock
                                    code={endpoint.sampleResponse}
                                    language="json"
                                    title="200 OK"
                                  />
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
