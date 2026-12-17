"use client";

/** Delivery history of a registered webhook endpoint, for debugging. */

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import {
  listWebhookDeliveries,
  listWebhookEndpoints,
  type DeliveryLog,
  type DeliveryStatus,
} from "@/services/webhookLogsService";

export const PAGE_SIZE = 20;

const STATUS_STYLES: Record<DeliveryStatus, { label: string; className: string }> = {
  delivered: {
    label: "Delivered",
    className: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  },
  pending: {
    label: "Pending",
    className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  },
  processing: {
    label: "Processing",
    className: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  },
  failed: {
    label: "Failed",
    className: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  },
  dead_letter: {
    label: "Gave up",
    className: "bg-gray-200 text-gray-800 dark:bg-white/10 dark:text-gray-300",
  },
};

const BUTTON =
  "inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:border-primary disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:text-gray-300";

type Loadable<T> =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; data: T };

/**
 * Runs `load` whenever its identity changes. A result belonging to an earlier
 * request is never shown: until the current one settles the state is loading.
 */
function useRequest<T>(load: ((signal: AbortSignal) => Promise<T>) | null): Loadable<T> {
  const [result, setResult] = useState<{ load: unknown; value: Loadable<T> } | null>(null);

  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ load, value: { state: "ready", data } });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : "The request failed.";
        setResult({ load, value: { state: "error", message } });
      });
    return () => controller.abort();
  }, [load]);

  return result && result.load === load ? result.value : { state: "loading" };
}

function Timestamp({ value }: { value?: string | null }) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return <span aria-label="Not available">—</span>;
  return <time dateTime={date.toISOString()}>{date.toLocaleString()}</time>;
}

function ErrorNotice({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300"
    >
      <p>{message}</p>
      <button type="button" onClick={onRetry} className={BUTTON}>
        Try again
      </button>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="status"
      className="rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-500 dark:border-white/10 dark:text-gray-400"
    >
      {children}
    </p>
  );
}

function DeliveryRow({ delivery }: { delivery: DeliveryLog }) {
  const status = STATUS_STYLES[delivery.status] ?? {
    label: delivery.status,
    className: "bg-gray-200 text-gray-800",
  };
  const retryScheduled = delivery.status === "pending" || delivery.status === "failed";

  return (
    <tr className="border-t border-gray-100 dark:border-white/5">
      <td className="px-4 py-3">
        <span
          className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${status.className}`}
        >
          {status.label}
        </span>
      </td>
      <td className="px-4 py-3 font-mono">{delivery.responseCode ?? "No response"}</td>
      <td className="px-4 py-3">{delivery.eventType}</td>
      <td className="px-4 py-3">{delivery.attempts}</td>
      <td className="whitespace-nowrap px-4 py-3">
        {delivery.latencyMs === null ? "—" : `${delivery.latencyMs} ms`}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <Timestamp value={delivery.createdAt} />
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <Timestamp value={delivery.deliveredAt} />
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <Timestamp value={retryScheduled ? delivery.nextAttemptAt : null} />
      </td>
    </tr>
  );
}

const COLUMNS = [
  "Status",
  "HTTP code",
  "Event",
  "Attempts",
  "Latency",
  "Created",
  "Delivered",
  "Next attempt",
];

export default function WebhookLogsTable() {
  const { token } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [endpointsReload, setEndpointsReload] = useState(0);
  const [deliveriesReload, setDeliveriesReload] = useState(0);

  const loadEndpoints = useCallback(
    (signal: AbortSignal) => {
      void endpointsReload;
      return listWebhookEndpoints({ token: token as string, signal });
    },
    [token, endpointsReload],
  );
  const endpoints = useRequest(token ? loadEndpoints : null);

  const endpointList = endpoints.state === "ready" ? endpoints.data : [];
  const webhookId = selectedId ?? endpointList[0]?.id ?? null;

  const loadDeliveries = useCallback(
    (signal: AbortSignal) => {
      void deliveriesReload;
      return listWebhookDeliveries(webhookId as string, {
        token: token as string,
        limit: PAGE_SIZE,
        skip: page * PAGE_SIZE,
        signal,
      });
    },
    [token, webhookId, page, deliveriesReload],
  );
  const deliveries = useRequest(token && webhookId ? loadDeliveries : null);

  if (!token) return <Notice>Sign in to view webhook delivery logs.</Notice>;
  if (endpoints.state === "loading") return <Notice>Loading webhook endpoints…</Notice>;
  if (endpoints.state === "error") {
    return (
      <ErrorNotice
        message={endpoints.message}
        onRetry={() => setEndpointsReload((count) => count + 1)}
      />
    );
  }
  if (!webhookId) return <Notice>No webhook endpoints are registered yet.</Notice>;

  const total = deliveries.state === "ready" ? deliveries.data.total : 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="flex min-w-0 flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
          Endpoint
          <select
            value={webhookId}
            onChange={(event) => {
              setSelectedId(event.target.value);
              setPage(0);
            }}
            className="max-w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-darkblue"
          >
            {endpointList.map((endpoint) => (
              <option key={endpoint.id} value={endpoint.id}>
                {endpoint.url}
                {endpoint.isActive ? "" : " (inactive)"}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={BUTTON}
          disabled={deliveries.state === "loading"}
          onClick={() => setDeliveriesReload((count) => count + 1)}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </button>
      </div>

      {deliveries.state === "loading" && <Notice>Loading deliveries…</Notice>}
      {deliveries.state === "error" && (
        <ErrorNotice
          message={deliveries.message}
          onRetry={() => setDeliveriesReload((count) => count + 1)}
        />
      )}
      {deliveries.state === "ready" && deliveries.data.deliveries.length === 0 && (
        <Notice>No deliveries recorded for this endpoint.</Notice>
      )}
      {deliveries.state === "ready" && deliveries.data.deliveries.length > 0 && (
        <div
          className="overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10"
          tabIndex={0}
          role="region"
          aria-label="Webhook delivery history"
        >
          <table className="w-full text-left text-sm text-gray-700 dark:text-gray-300">
            <caption className="sr-only">Webhook deliveries, newest first</caption>
            <thead className="bg-gray-50 dark:bg-white/5">
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {deliveries.data.deliveries.map((delivery) => (
                <DeliveryRow key={delivery.id} delivery={delivery} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(pageCount > 1 || page > 0) && deliveries.state === "ready" && (
        <nav aria-label="Delivery log pages" className="flex items-center justify-end gap-3 text-sm">
          <button type="button" className={BUTTON} disabled={page === 0} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>
            Page {page + 1} of {pageCount}
          </span>
          <button
            type="button"
            className={BUTTON}
            disabled={page + 1 >= pageCount}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
