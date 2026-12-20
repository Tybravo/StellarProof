"use client";

/**
 * Picks the plan being bought from the URL, for example
 * `/checkout/fiat?plan=business&billing=yearly`.
 */

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

import { UI_MESSAGES } from "@/lib/checkout/messages";
import { isBillingPeriod } from "@/lib/checkout/plans";

import FiatCheckout from "./FiatCheckout";

function CheckoutForRequestedPlan() {
  const searchParams = useSearchParams();
  // An unknown plan is passed through so the server rejects it, rather than
  // silently charging for the default one.
  const planId = searchParams?.get("plan") || undefined;
  const billing = searchParams?.get("billing");

  return (
    <FiatCheckout
      planId={planId}
      billingPeriod={isBillingPeriod(billing) ? billing : undefined}
    />
  );
}

export default function FiatCheckoutFromUrl() {
  return (
    <Suspense
      fallback={
        <p role="status" className="flex items-center gap-2 text-sm text-gray-500">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          {UI_MESSAGES.LOADING}
        </p>
      }
    >
      <CheckoutForRequestedPlan />
    </Suspense>
  );
}
