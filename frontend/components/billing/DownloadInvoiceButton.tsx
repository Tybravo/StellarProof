"use client";

import React, { useRef, useState } from "react";
import { pdf } from "@react-pdf/renderer";
import { Download, Loader2 } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import type { Invoice } from "@/services/billingMock";
import InvoiceTemplate from "@/components/billing/InvoiceTemplate";
import { downloadBlob } from "@/utils/downloadBlob";

/** Every PDF file starts with this signature. */
const PDF_SIGNATURE = "%PDF-";

// FileReader rather than `blob.text()`, which jsdom does not implement.
function readText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

/** Invoice ids come from the API, so keep path separators and the like out. */
function invoiceFilename(invoice: Invoice): string {
  return `${invoice.id.replace(/[^A-Za-z0-9._-]+/g, "_")}.pdf`;
}

/**
 * Generates the invoice PDF as a Blob (via @react-pdf/renderer) and triggers a
 * browser download of it. Rejects instead of saving a file that is not a PDF.
 */
export async function downloadInvoicePdf(invoice: Invoice): Promise<void> {
  const blob = await pdf(<InvoiceTemplate invoice={invoice} />).toBlob();
  const signature = await readText(blob.slice(0, PDF_SIGNATURE.length));
  if (signature !== PDF_SIGNATURE) {
    throw new Error("Generated invoice is not a valid PDF.");
  }
  downloadBlob(blob, invoiceFilename(invoice));
}

export interface DownloadInvoiceButtonProps {
  invoice: Invoice;
}

export default function DownloadInvoiceButton({ invoice }: DownloadInvoiceButtonProps) {
  const { addToast } = useToast();
  const [isDownloading, setIsDownloading] = useState(false);
  // A ref, because a second click can arrive before the disabled state renders.
  const inFlight = useRef(false);

  const handleClick = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setIsDownloading(true);
    try {
      await downloadInvoicePdf(invoice);
    } catch (err) {
      console.error("Failed to generate invoice PDF:", err);
      addToast({ type: "error", message: `Failed to download ${invoice.id}. Please try again.` });
    } finally {
      inFlight.current = false;
      setIsDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isDownloading}
      aria-busy={isDownloading}
      aria-label={`Download PDF for invoice ${invoice.id}`}
      data-testid={`download-${invoice.id}`}
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-200 dark:border-white/10 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
    >
      {isDownloading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      Download PDF
    </button>
  );
}
