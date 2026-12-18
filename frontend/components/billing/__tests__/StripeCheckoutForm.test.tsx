import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { loadStripe } from "@stripe/stripe-js";

import StripeCheckoutForm from "../StripeCheckoutForm";
import { resetStripePromise } from "@/app/checkout/fiat/stripe-client";
import FiatCheckoutFromUrl from "@/app/checkout/fiat/FiatCheckoutFromUrl";
import { UI_MESSAGES } from "@/lib/checkout/messages";

let mockSearch = "";
jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(mockSearch),
}));
jest.mock("@stripe/stripe-js", () => ({ loadStripe: jest.fn() }));
jest.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PaymentElement: () => <div data-testid="stripe-payment-element" />,
  useStripe: () => ({}),
  useElements: () => ({}),
}));

const mockedLoadStripe = loadStripe as jest.Mock;
const fetchMock = jest.fn();
const session = {
  clientSecret: "pi_1_secret_2",
  amount: 2900,
  currency: "usd",
  planId: "business",
  planName: "Business",
  billingPeriod: "monthly",
  paymentIntentId: "pi_1",
};

/** The order each PaymentIntent request asked for. */
const requestedOrders = () =>
  fetchMock.mock.calls.map(([, init]) => JSON.parse((init as RequestInit).body as string));

beforeEach(() => {
  mockSearch = "";
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_dummy";
  resetStripePromise();
  mockedLoadStripe.mockReset().mockResolvedValue({});
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => session });
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  delete process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
});

describe("StripeCheckoutForm", () => {
  it("embeds the card form on its own, without requiring a summary", async () => {
    render(<StripeCheckoutForm planId="business" />);

    expect(await screen.findByTestId("stripe-payment-element")).toBeInTheDocument();
    expect(requestedOrders()).toEqual([{ planId: "business", billingPeriod: "monthly" }]);
  });

  it("hands the server-confirmed order to the summary", async () => {
    const renderSummary = jest.fn(() => null);
    render(<StripeCheckoutForm planId="business" renderSummary={renderSummary} />);

    await waitFor(() =>
      expect(renderSummary).toHaveBeenLastCalledWith({
        planName: "Business",
        amount: 2900,
        currency: "usd",
        pending: false,
      }),
    );
  });

  it("discards the previous PaymentIntent when the order changes", async () => {
    const { rerender } = render(<StripeCheckoutForm planId="business" />);
    await screen.findByTestId("stripe-payment-element");

    fetchMock.mockReturnValue(new Promise(() => {}));
    rerender(<StripeCheckoutForm planId="enterprise" />);

    expect(screen.queryByTestId("stripe-payment-element")).not.toBeInTheDocument();
    expect(screen.getByTestId("payment-loading")).toBeInTheDocument();
    expect(requestedOrders()[1]).toEqual({ planId: "enterprise", billingPeriod: "monthly" });
  });

  it("reports a Stripe.js load failure and recovers on retry", async () => {
    mockedLoadStripe.mockRejectedValueOnce(new Error("blocked"));
    render(<StripeCheckoutForm />);

    expect(await screen.findByRole("alert")).toHaveTextContent(UI_MESSAGES.STRIPE_LOAD_FAILED);

    fireEvent.click(screen.getByTestId("retry-payment-intent"));

    expect(await screen.findByTestId("stripe-payment-element")).toBeInTheDocument();
    expect(mockedLoadStripe).toHaveBeenCalledTimes(2);
  });
});

describe("FiatCheckoutFromUrl", () => {
  it.each([
    ["plan=business&billing=yearly", { planId: "business", billingPeriod: "yearly" }],
    ["", { planId: "personal", billingPeriod: "monthly" }],
    ["plan=&billing=weekly", { planId: "personal", billingPeriod: "monthly" }],
    // Sent as-is for the server to reject, never swapped for the default plan.
    ["plan=platinum", { planId: "platinum", billingPeriod: "monthly" }],
  ])("requests the order described by ?%s", async (search, expected) => {
    mockSearch = search;
    render(<FiatCheckoutFromUrl />);

    await screen.findByTestId("stripe-payment-element");
    expect(requestedOrders()).toEqual([expected]);
  });
});
