"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Receipt } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { fetchInvoices, type Invoice } from "@/services/billingMock";
import BillingHistoryTable from "@/components/billing/BillingHistoryTable";
import { downloadInvoicePdf } from "@/components/billing/DownloadInvoiceButton";

export { downloadInvoicePdf };

export interface InvoicesViewProps {
  /**
   * Invoices to render. When provided, the view is fully controlled and does
   * not fetch anything itself, so a parent (e.g. the billing dashboard) can
   * own the data source. When omitted, the view loads the signed-in user's
   * invoices itself.
   */
  invoices?: Invoice[];
  /** Loading flag, controlled mode only. */
  isLoading?: boolean;
  /** Error message, controlled mode only; renders the error state. */
  error?: string | null;
  /** Called when the user presses "Try again" in the error state. */
  onRetry?: () => void;
  /** Hides the title block when the parent already renders one. */
  showHeader?: boolean;
}

export default function InvoicesView({
  invoices: invoicesProp,
  isLoading: isLoadingProp,
  error: errorProp,
  onRetry,
  showHeader = true,
}: InvoicesViewProps = {}) {
  const { user } = useAuth();

  const email = user?.email ?? "user@stellarproof.com";
  const isControlled = invoicesProp !== undefined;

  const [ownInvoices, setOwnInvoices] = useState<Invoice[]>([]);
  const [isOwnLoading, setIsOwnLoading] = useState(true);
  const [ownError, setOwnError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (isControlled) return;

    let cancelled = false;

    fetchInvoices(email)
      .then((data) => {
        if (!cancelled) setOwnInvoices(data);
      })
      .catch((err) => {
        console.error("Failed to load invoices:", err);
        if (!cancelled) setOwnError("We could not load your invoices. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setIsOwnLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [email, isControlled, reloadToken]);

  const invoices = isControlled ? invoicesProp : ownInvoices;
  const isLoading = isControlled ? isLoadingProp === true : isOwnLoading;
  const error = isControlled ? errorProp ?? null : ownError;

  const handleRetry = useCallback(() => {
    if (onRetry) {
      onRetry();
      return;
    }
    // Re-arm the loading state here rather than in the effect, so the effect
    // body stays free of synchronous setState calls.
    setIsOwnLoading(true);
    setOwnError(null);
    setReloadToken((token) => token + 1);
  }, [onRetry]);

  return (
    <div className="w-full space-y-6">
      {showHeader && (
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 border border-primary/20">
            <Receipt className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Billing &amp; Invoices</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              View and download PDF copies of your past invoices.
            </p>
          </div>
        </div>
      )}

      <BillingHistoryTable
        invoices={invoices}
        isLoading={isLoading}
        error={error}
        onRetry={handleRetry}
      />
    </div>
  );
}
