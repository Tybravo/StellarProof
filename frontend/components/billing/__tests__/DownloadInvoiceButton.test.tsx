import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import DownloadInvoiceButton from "../DownloadInvoiceButton";
import type { Invoice } from "@/services/billingMock";

const mockToBlob = jest.fn();
jest.mock("@react-pdf/renderer", () => ({
  pdf: jest.fn(() => ({ toBlob: mockToBlob })),
  StyleSheet: { create: (styles: unknown) => styles },
}));
jest.mock("@/components/billing/InvoiceTemplate", () => ({ __esModule: true, default: () => null }));

const mockDownloadBlob = jest.fn();
jest.mock("@/utils/downloadBlob", () => ({
  downloadBlob: (...args: unknown[]) => mockDownloadBlob(...args),
}));

const mockAddToast = jest.fn();
jest.mock("@/context/ToastContext", () => ({
  useToast: () => ({ addToast: mockAddToast }),
}));

const INVOICE: Invoice = {
  id: "INV/2026 1",
  issuedAt: "2026-06-15T12:00:00.000Z",
  dueAt: "2026-07-15T12:00:00.000Z",
  status: "paid",
  billedToName: "Test User",
  billedToEmail: "buyer@example.com",
  currency: "USD",
  lineItems: [],
};

const PDF = new Blob(["%PDF-1.4 fake"], { type: "application/pdf" });

describe("DownloadInvoiceButton", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it("downloads the PDF under a safe filename", async () => {
    mockToBlob.mockResolvedValue(PDF);
    render(<DownloadInvoiceButton invoice={INVOICE} />);

    fireEvent.click(screen.getByRole("button"));

    await waitFor(() => expect(mockDownloadBlob).toHaveBeenCalledWith(PDF, "INV_2026_1.pdf"));
    expect(mockAddToast).not.toHaveBeenCalled();
  });

  it("is busy while generating and ignores repeat clicks", async () => {
    let resolve: (blob: Blob) => void = () => {};
    mockToBlob.mockReturnValue(new Promise<Blob>((done) => (resolve = done)));
    render(<DownloadInvoiceButton invoice={INVOICE} />);
    const button = screen.getByRole("button");

    fireEvent.click(button);
    fireEvent.click(button);

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(mockToBlob).toHaveBeenCalledTimes(1);

    resolve(PDF);
    await waitFor(() => expect(button).toBeEnabled());
  });

  it("does not save a file that is not a PDF", async () => {
    mockToBlob.mockResolvedValue(new Blob(["<html>error</html>"]));
    render(<DownloadInvoiceButton invoice={INVOICE} />);

    fireEvent.click(screen.getByRole("button"));

    await waitFor(() =>
      expect(mockAddToast).toHaveBeenCalledWith(expect.objectContaining({ type: "error" })),
    );
    expect(mockDownloadBlob).not.toHaveBeenCalled();
    expect(screen.getByRole("button")).toBeEnabled();
  });
});
