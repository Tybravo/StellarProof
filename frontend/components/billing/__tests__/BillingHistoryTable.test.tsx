import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import BillingHistoryTable from "../BillingHistoryTable";
import type { Invoice } from "@/services/billingMock";

jest.mock("../DownloadInvoiceButton", () => ({
  __esModule: true,
  default: ({ invoice }: { invoice: Invoice }) => <button>Download {invoice.id}</button>,
}));

function invoice(id: string, extra: Partial<Invoice> = {}): Invoice {
  return {
    id,
    issuedAt: "2026-06-15T12:00:00.000Z",
    dueAt: "2026-07-15T12:00:00.000Z",
    status: "paid",
    billedToName: "Test User",
    billedToEmail: "buyer@example.com",
    currency: "USD",
    lineItems: [{ description: "Pro plan", quantity: 2, unitPrice: 24.5 }],
    ...extra,
  };
}

describe("BillingHistoryTable", () => {
  it("lists the date, amount and payment method of each invoice", () => {
    render(
      <BillingHistoryTable
        invoices={[
          invoice("A", { paymentMethod: { type: "card", brand: "Visa", last4: "4242" } }),
          invoice("B", { paymentMethod: { type: "crypto", brand: "XLM" } }),
          invoice("C", { paymentMethod: { type: "bank_transfer" } }),
          invoice("D"),
        ]}
      />,
    );

    const first = within(screen.getByTestId("invoice-row-A"));
    expect(first.getByText("Jun 15, 2026")).toBeInTheDocument();
    expect(first.getByText("$49.00")).toBeInTheDocument();
    expect(first.getByText("Visa ending 4242")).toBeInTheDocument();
    expect(first.getByRole("button", { name: "Download A" })).toBeInTheDocument();

    expect(within(screen.getByTestId("invoice-row-B")).getByText("XLM")).toBeInTheDocument();
    expect(within(screen.getByTestId("invoice-row-C")).getByText("Bank transfer")).toBeInTheDocument();
    expect(within(screen.getByTestId("invoice-row-D")).getByText("Not recorded")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Payment method" })).toBeInTheDocument();
  });

  it("shows loading, empty and error states", () => {
    const onRetry = jest.fn();
    const { rerender } = render(<BillingHistoryTable invoices={[]} isLoading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading invoices");

    rerender(<BillingHistoryTable invoices={[]} />);
    expect(screen.getByText("No invoices yet.")).toBeInTheDocument();

    rerender(<BillingHistoryTable invoices={[]} error="Billing is down" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Billing is down");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
