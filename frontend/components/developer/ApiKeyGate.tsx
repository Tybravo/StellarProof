"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { listApiKeys, type ApiKey } from "@/services/apiKeyService";

export interface ApiKeyGateProps {
  /** Protected SDK sections rendered once the integrator has at least one API key. */
  children: React.ReactNode;
  /** Optional explicit override (useful for previews and tests). */
  hasApiKeyOverride?: boolean;
  /** Destination for the CTA that generates an API key. */
  generateKeyHref?: string;
  /** Heading shown in the gate card when no API key is present. */
  title?: string;
  /** Supporting explanation shown below the heading. */
  description?: string;
}

/**
 * Gate wrapper for SDK sections that require an active API key.
 * Checks `listApiKeys` for the signed-in user and renders a clear CTA
 * prompting them to generate a key before accessing live SDK samples.
 */
export default function ApiKeyGate({
  children,
  hasApiKeyOverride,
  generateKeyHref = "/dashboard/developer/keys",
  title = "Generate an API key to unlock SDK samples",
  description = "StellarProof SDK requests authenticate with an x-api-key header. Create a developer API key in your dashboard to access runnable code samples and test credentials.",
}: ApiKeyGateProps) {
  const { token } = useAuth();
  const [keys, setKeys] = useState<ApiKey[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (hasApiKeyOverride !== undefined || !token) return;

    const controller = new AbortController();

    listApiKeys(token, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setKeys(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Unable to verify API keys.");
      });

    return () => controller.abort();
  }, [token, hasApiKeyOverride, reloadCount]);

  const handleRetry = useCallback(() => {
    setError(null);
    setKeys(null);
    setReloadCount((prev) => prev + 1);
  }, []);

  if (hasApiKeyOverride === true) {
    return <>{children}</>;
  }

  const loading = Boolean(token) && keys === null && error === null;

  if (loading) {
    return (
      <div
        role="status"
        className="flex items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white p-10 text-sm text-gray-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-gray-400"
      >
        <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        <span>Checking your API key status…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-6 sm:flex-row sm:items-center sm:justify-between dark:border-red-900/40 dark:bg-red-950/30"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-red-800 dark:text-red-200">
              Could not verify API key status
            </p>
            <p className="mt-1 text-xs text-red-700 dark:text-red-300">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleRetry}
          className="inline-flex shrink-0 items-center justify-center rounded-xl border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200 dark:hover:bg-red-900/50"
        >
          Try again
        </button>
      </div>
    );
  }

  const hasKey = hasApiKeyOverride !== false && Array.isArray(keys) && keys.length > 0;

  if (!hasKey) {
    return (
      <section
        aria-label="API key required"
        className="rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/5 via-white to-blue-50/60 p-6 sm:p-8 dark:border-primary/30 dark:from-darkblue/80 dark:via-[#020617] dark:to-darkblue/40"
      >
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary dark:bg-primary/25 dark:text-primary-light">
              <KeyRound className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                No active API key
              </span>
              <h3 className="mt-2 text-lg font-bold text-gray-900 dark:text-white">
                {title}
              </h3>
              <p className="mt-1 max-w-2xl text-sm text-gray-600 dark:text-gray-300">
                {description}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2 sm:items-end">
            <Link
              href={generateKeyHref}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-button-glow transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <span>Generate API Key</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Takes less than 10 seconds
            </span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {keys && keys.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              SDK samples unlocked using active key{" "}
              <strong className="font-semibold">{keys[0].name}</strong>
              {keys[0].prefix ? ` (${keys[0].prefix}…)` : ""}
            </span>
          </div>
          <Link
            href={generateKeyHref}
            className="font-semibold underline hover:no-underline"
          >
            Manage keys
          </Link>
        </div>
      )}
      {children}
    </div>
  );
}
