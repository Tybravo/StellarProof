"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, Check } from "lucide-react";
import { motion } from "framer-motion";
import {
  SUBSCRIPTION_PLANS,
  planPrice,
  planPriceXlm,
  type SubscriptionPlan,
} from "@/config/plans";

export type Currency = "USD" | "XLM";

export type BillingPeriod = "monthly" | "yearly";

interface PricingTiersProps {
  /** Plans to display, defaulting to the whole catalogue. */
  plans?: SubscriptionPlan[];
  currency?: Currency;
  billingPeriod?: BillingPeriod;
  /** Shows placeholders while the plans are being loaded. */
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

const GRID = "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8";

/** Renders an amount in the selected currency, e.g. "$9" or "50 XLM". */
export function formatPrice(amount: number, currency: Currency): string {
  return currency === "USD" ? `$${amount}` : `${amount} XLM`;
}

/** The amount a plan costs for one billing period in the selected currency. */
export function priceFor(
  plan: SubscriptionPlan,
  currency: Currency,
  billingPeriod: BillingPeriod
): number {
  const interval = billingPeriod === "yearly" ? "year" : "month";
  return currency === "USD" ? planPrice(plan, interval) : planPriceXlm(plan, interval);
}

/** The "/month" or "/year" suffix shown next to a price. */
export function periodSuffix(billingPeriod: BillingPeriod): string {
  return billingPeriod === "yearly" ? "/year" : "/month";
}

/**
 * What a visitor keeps by paying yearly instead of twelve times monthly,
 * together with the number of months the yearly price covers for free.
 */
function yearlySaving(plan: SubscriptionPlan, currency: Currency) {
  const monthly = priceFor(plan, currency, "monthly");
  const yearly = priceFor(plan, currency, "yearly");
  const amount = monthly * 12 - yearly;
  const freeMonths = monthly > 0 ? 12 - yearly / monthly : 0;

  return { amount, freeMonths };
}

export default function PricingTiers({
  plans = SUBSCRIPTION_PLANS,
  currency = "USD",
  billingPeriod = "monthly",
  isLoading = false,
  error = null,
  onRetry,
}: PricingTiersProps) {
  const isYearly = billingPeriod === "yearly";

  if (isLoading) {
    return (
      <div className={GRID} role="status" data-testid="pricing-tiers-loading">
        <span className="sr-only">Loading plans</span>
        {[0, 1, 2, 3].map((placeholder) => (
          <div
            key={placeholder}
            aria-hidden="true"
            className="h-96 animate-pulse rounded-2xl border border-gray-200 bg-gray-100 dark:border-white/10 dark:bg-white/5"
          />
        ))}
      </div>
    );
  }

  if (error || plans.length === 0) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-800 dark:bg-red-900/20"
      >
        <AlertTriangle className="h-6 w-6 text-red-500" aria-hidden="true" />
        <p className="text-sm text-red-700 dark:text-red-300">
          {error ?? "No plans are available right now."}
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90"
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  return (
    <div data-testid="pricing-cards" className={GRID}>
      {plans.map((plan, index) => {
        const { amount: saving, freeMonths } = yearlySaving(plan, currency);
        // The Free plan costs nothing either way, so there is nothing to save.
        const showSaving = isYearly && saving > 0;

        return (
          <motion.div
            key={plan.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className={`relative rounded-2xl border bg-white dark:bg-darkblue p-6 shadow-sm hover:shadow-md transition-all ${
              plan.popular
                ? "border-primary/50 ring-2 ring-primary/20"
                : "border-gray-200 dark:border-white/10"
            }`}
          >
            {plan.popular && (
              <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                <span className="bg-primary text-white text-xs font-semibold px-3 py-1 rounded-full shadow-sm">
                  Most Popular
                </span>
              </div>
            )}

            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
              {plan.name}
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              {plan.description}
            </p>

            <div className="mb-6">
              <div className="flex flex-wrap items-baseline gap-1">
                <span className="text-4xl font-bold text-gray-900 dark:text-white">
                  {formatPrice(priceFor(plan, currency, billingPeriod), currency)}
                </span>
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {periodSuffix(billingPeriod)}
                </span>
              </div>

              {showSaving && (
                <span className="mt-3 inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {freeMonths === 2
                    ? `Save ${formatPrice(saving, currency)} — two months free`
                    : `Save ${formatPrice(saving, currency)} a year`}
                </span>
              )}
            </div>

            <ul className="space-y-4 mb-8">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-3">
                  <Check className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="text-sm text-gray-600 dark:text-gray-300">{feature}</span>
                </li>
              ))}
            </ul>

            <Link
              href={plan.contactSalesOnly ? "/contact" : "/verify"}
              className={`block w-full text-center px-4 py-3 rounded-lg text-sm font-semibold transition-all ${
                plan.popular
                  ? "bg-primary text-white hover:bg-primary-dark shadow-button-glow"
                  : "border border-gray-300 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:border-primary hover:text-primary"
              }`}
            >
              {plan.contactSalesOnly ? "Contact Sales" : "Get Started"}
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}
