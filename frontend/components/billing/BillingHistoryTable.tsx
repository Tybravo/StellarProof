"use client";

import React from "react";
import { AlertCircle, FileText, Loader2 } from "lucide-react";
import {
  invoiceTotal,
  type Invoice,
  type InvoiceStatus,
  type PaymentMethod,
} from "@/services/billingMock";
import DownloadInvoiceButton from "@/components/billing/DownloadInvoiceButton";

function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** One-line summary of what an invoice covers, shown under its id. */
function invoiceSummary(invoice: Invoice): string {
  const [first, ...rest] = invoice.lineItems;
  if (!first) return "No line items";
  return rest.length > 0 ? `${first.description} +${rest.length} more` : first.description;
}

export function formatPaymentMethod(method?: PaymentMethod): string {
  if (!method) return "Not recorded";
  switch (method.type) {
    case "card": {
      const name = method.brand ?? "Card";
      return method.last4 ? `${name} ending ${method.last4}` : name;
    }
    case "bank_transfer":
      return method.last4 ? `Bank transfer ending ${method.last4}` : "Bank transfer";
    case "crypto":
      return method.brand ?? "Crypto";
  }
}

const STATUS_STYLE: Record<InvoiceStatus, string> = {
  paid: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 border border-green-200 dark:border-green-800",
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-800",
  overdue: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border border-red-200 dark:border-red-800",
};

const HEADER_CELL = "px-4 py-3 font-semibold text-gray-600 dark:text-gray-300";
const DATE_CELL = "whitespace-nowrap px-4 py-4 text-gray-600 dark:text-gray-300";

export interface BillingHistoryTableProps {
  invoices: Invoice[];
  isLoading?: boolean;
  /** When set, the error state is shown instead of the table. */
  error?: string | null;
  /** Called when the user presses "Try again" in the error state. */
  onRetry?: () => void;
}

function TableContent({ invoices, isLoading, error, onRetry }: BillingHistoryTableProps) {
  if (isLoading) {
    return (
      <div
        className="flex items-center justify-center gap-2 py-16 text-gray-500 dark:text-gray-400"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        <span className="text-sm">Loading invoices…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-3 py-16 text-center"
        role="alert"
        data-testid="invoices-error"
      >
        <AlertCircle className="h-10 w-10 text-red-400" aria-hidden="true" />
        <p className="text-sm text-gray-600 dark:text-gray-300">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  if (invoices.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
        <FileText className="h-10 w-10 text-gray-300 dark:text-gray-600" aria-hidden="true" />
        <p className="text-sm text-gray-500 dark:text-gray-400">No invoices yet.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">
          Your invoices, with issue date, due date, payment method, status, amount and a PDF
          download.
        </caption>
        <thead className="bg-gray-50 dark:bg-white/5 border-b border-gray-200 dark:border-white/10">
          <tr>
            <th scope="col" className={HEADER_CELL}>Invoice</th>
            <th scope="col" className={HEADER_CELL}>Issued</th>
            <th scope="col" className={`hidden md:table-cell ${HEADER_CELL}`}>Due</th>
            <th scope="col" className={HEADER_CELL}>Payment method</th>
            <th scope="col" className={HEADER_CELL}>Status</th>
            <th scope="col" className={`text-right ${HEADER_CELL}`}>Amount</th>
            <th scope="col" className={`text-right ${HEADER_CELL}`}>
              <span className="sr-only">Download</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
          {invoices.map((invoice) => (
            <tr
              key={invoice.id}
              data-testid={`invoice-row-${invoice.id}`}
              className="transition-colors hover:bg-gray-50 dark:hover:bg-white/5"
            >
              <td className="px-4 py-4">
                <span className="block font-medium text-gray-900 dark:text-white">{invoice.id}</span>
                <span className="block text-xs text-gray-500 dark:text-gray-400">
                  {invoiceSummary(invoice)}
                </span>
              </td>
              <td className={DATE_CELL}>{formatDate(invoice.issuedAt)}</td>
              <td className={`hidden md:table-cell ${DATE_CELL}`}>{formatDate(invoice.dueAt)}</td>
              <td className="whitespace-nowrap px-4 py-4 text-gray-600 dark:text-gray-300">
                {formatPaymentMethod(invoice.paymentMethod)}
              </td>
              <td className="px-4 py-4">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_STYLE[invoice.status]}`}
                >
                  {invoice.status}
                </span>
              </td>
              <td className="px-4 py-4 text-right tabular-nums text-gray-900 dark:text-white">
                {formatUsd(invoiceTotal(invoice))}
              </td>
              <td className="px-4 py-4 text-right">
                <DownloadInvoiceButton invoice={invoice} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Past invoices with dates, amounts, payment methods and a PDF download. */
export default function BillingHistoryTable(props: BillingHistoryTableProps) {
  return (
    <div
      className="rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-darkblue shadow-sm overflow-hidden"
      data-testid="invoices-panel"
    >
      <TableContent {...props} />
    </div>
  );
}
