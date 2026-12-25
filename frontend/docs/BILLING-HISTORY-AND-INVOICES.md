
# Frontend Billing History and Invoices UI

This document describes the billing history table, its columns, the data it displays, and how invoice PDF downloads work in the StellarProof frontend.

## 1. Where the UI Lives

| Path | Responsibility |
|---|---|
| `app/dashboard/billing/page.tsx` | Billing dashboard page: subscription card, plan manager, outstanding balance, and the invoices section |
| `app/dashboard/billing/invoices.tsx` | `InvoicesView` wrapper; renders the header and `BillingHistoryTable`, and re-exports `downloadInvoicePdf` |
| `components/billing/BillingHistoryTable.tsx` | The invoice table and its loading, empty, and error states |
| `components/billing/DownloadInvoiceButton.tsx` | "Download PDF" button and `downloadInvoicePdf()` |
| `components/billing/InvoiceTemplate.tsx` | `@react-pdf/renderer` document layout for one invoice |
| `utils/downloadBlob.ts` | Browser file download from a `Blob` |
| `services/billingService.ts` | Live billing API client (`fetchBillingInvoices`) and API-to-UI mapping |
| `services/billingMock.ts` | `Invoice` types, `invoiceTotal()`, and sample invoice data |

The billing dashboard is routed at `/dashboard/billing` (see [Next.js App Router Structure](./APP_ROUTER.md)).

`InvoicesView` supports two modes:

- **Controlled mode**: `app/dashboard/billing/page.tsx` passes `invoices`, `isLoading`, `error`, and `onRetry` from `fetchBillingInvoices()`, with `showHeader={false}` because the page renders its own "Invoices" heading.
- **Standalone mode**: when `invoices` is not passed, `InvoicesView` calls `fetchInvoices()` from `services/billingMock.ts` itself and renders its own "Billing & Invoices" header. This mode uses sample data only.

## 2. Data Source and Fallback

`fetchBillingInvoices()` in `services/billingService.ts` requests:

```text
GET {NEXT_PUBLIC_API_URL}/api/v1/users/me/invoices
```

`NEXT_PUBLIC_API_URL` defaults to `http://localhost:4000` when unset. When a session token exists in `localStorage` under `stellarproof_auth`, the request includes `Authorization: Bearer <token>`.

The expected response is an envelope with `data` containing either an array of invoices or an object with an `invoices` array. `mapApiInvoice()` normalizes each entry into the `Invoice` shape defined in `services/billingMock.ts`:

- `id`: `invoiceNumber`, then `id`, then `_id`, then `"UNKNOWN"`.
- `issuedAt`: `issuedAt`, then `createdAt`, normalized to ISO; unusable values fall back to the Unix epoch.
- `dueAt`: `dueAt`, then `dueDate`, then `issuedAt`, then `createdAt`.
- `status`: lowercased and restricted to `paid`, `pending`, or `overdue`; anything else becomes `pending`.
- `billedToName` / `billedToEmail`: API values, with `"StellarProof User"` and the current user's email as defaults.
- `currency`: always `"USD"`.
- `lineItems`: mapped from API line items, or synthesized as a single `"Subscription charge"` item from `amountUsd` when no line items are supplied.
- `paymentMethod`: restricted to `card`, `bank_transfer`, or `crypto`; `last4` is kept only when it is exactly four digits, so a full account number is never rendered.

API invoices are sorted newest `issuedAt` first. If the API is unreachable, returns a non-OK status, a non-JSON body, or an unexpected shape, `fetchBillingInvoices()` resolves with the three sample invoices from `services/billingMock.ts` and reports `source: "sample"`. The billing dashboard shows a warning banner when either subscription or invoice data came from the sample fallback:

> The billing API is unavailable, so sample figures are shown. Reconnect to see your live subscription and invoices.

The dashboard also displays `Outstanding balance: $X.XX`, computed as the sum of `invoiceTotal()` for invoices whose status is not `paid`.

## 3. Table Columns

`BillingHistoryTable.tsx` renders one row per invoice with seven columns:

| Column | What is displayed |
|---|---|
| **Invoice** | `invoice.id` on the first line, with a one-line summary underneath from `invoiceSummary()`: the first line item's `description`, or `<first description> +N more` when there are additional line items, or `No line items` when the list is empty |
| **Issued** | `invoice.issuedAt` formatted as `en-US` numeric year, short month, and day (for example, `Jun 15, 2026`); nowrap |
| **Due** | `invoice.dueAt` in the same date format; hidden below the `md` breakpoint (`hidden md:table-cell`); nowrap |
| **Payment method** | `formatPaymentMethod()`: `card` shows `brand ?? "Card"` plus ` ending <last4>` when `last4` is present; `bank_transfer` shows `Bank transfer ending <last4>` or `Bank transfer`; `crypto` shows `brand ?? "Crypto"`; missing payment method shows `Not recorded` |
| **Status** | Capitalized status badge (`paid`, `pending`, `overdue`) with green, yellow, or red colors for light and dark themes |
| **Amount** | Right-aligned, tabular figures; `invoiceTotal(invoice)` formatted as `$X.XX` with two decimal places. `invoiceTotal()` sums `quantity * unitPrice` over `invoice.lineItems` |
| **Download** | Right-aligned action column with a visually hidden `Download` header; contains the `DownloadInvoiceButton` for that row |

The table is wrapped in `overflow-x-auto`, has a screen-reader-only `<caption>` describing the columns, uses `scope="col"` on headers, and gives each row `data-testid="invoice-row-<invoice.id>"`.

### States

| State | Behavior |
|---|---|
| Loading (`isLoading`) | Centered spinner with `Loading invoices…` and `role="status"` / `aria-live="polite"` |
| Error (`error`) | Centered alert (`role="alert"`, `data-testid="invoices-error"`) with the error message and, when `onRetry` is provided, a `Try again` button |
| Empty (`invoices.length === 0`) | Centered file icon and `No invoices yet.` |

## 4. Invoice Download Behavior

Each row's action column renders `DownloadInvoiceButton`, labeled `Download PDF` with `aria-label="Download PDF for invoice <invoice.id>"`.

1. **Client-side PDF generation**: `downloadInvoicePdf(invoice)` calls `pdf(<InvoiceTemplate invoice={invoice} />).toBlob()` from `@react-pdf/renderer`. No server endpoint generates or stores the PDF.
2. **PDF content** (`InvoiceTemplate.tsx`): a single A4 page with the StellarProof brand and `INVOICE` heading plus `invoice.id`, `Billed To` name and email, `Issued`, `Due`, `Status`, a line-item table (`Description`, `Qty`, `Unit Price`, `Amount`), `Total Due (USD)` computed by `invoiceTotal()`, and a footer with `billing@stellarproof.io`. Dates in the PDF use long month names (for example, `June 15, 2026`).
3. **Signature check**: the first five bytes of the generated `Blob` are read with `FileReader` and compared to `%PDF-`. If they do not match, `downloadInvoicePdf()` throws `Generated invoice is not a valid PDF.` and no file is saved.
4. **Safe filename**: `invoice.id.replace(/[^A-Za-z0-9._-]+/g, "_")` plus `.pdf`, so path separators and other characters from API-supplied IDs cannot affect the filename. For example, `INV/2026 1` becomes `INV_2026_1.pdf`.
5. **Browser download**: `downloadBlob()` in `utils/downloadBlob.ts` creates an object URL, clicks a temporary off-DOM `<a download>` element, removes the element, and revokes the object URL.
6. **In-flight and error handling**: the button sets `disabled` and `aria-busy`, shows a spinner while generating, and uses an `inFlight` ref to ignore repeat clicks before the disabled state renders. On failure it logs `Failed to generate invoice PDF:` to the console and shows an error toast: `Failed to download <invoice.id>. Please try again.`

`downloadInvoicePdf` is also re-exported from `app/dashboard/billing/invoices.tsx`.

## 5. Related Documentation

- [Getting Started](./GETTING_STARTED.md)
- [Environment Variables](./ENVIRONMENT_VARIABLES.md)
- [Next.js App Router Structure](./APP_ROUTER.md)
