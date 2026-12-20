"use client";

/**
 * The fiat checkout page body: the shared `<StripeCheckoutForm>` with an order
 * summary beside it. The two render as siblings so the page keeps its
 * two-column `lg:grid-cols-[1fr_420px]` layout.
 */

import StripeCheckoutForm, {
  type StripeCheckoutFormProps,
} from "@/components/billing/StripeCheckoutForm";

import OrderSummary from "./OrderSummary";

export type FiatCheckoutProps = Pick<StripeCheckoutFormProps, "planId" | "billingPeriod">;

export default function FiatCheckout(props: FiatCheckoutProps) {
  return (
    <StripeCheckoutForm {...props} renderSummary={(summary) => <OrderSummary {...summary} />} />
  );
}
