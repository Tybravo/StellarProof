"use client";

/**
 * Upgrade, downgrade, cancel and resume actions for the current subscription.
 * Upgrades are paid in XLM through `XlmCheckoutModal`.
 */

import React, { useState } from "react";
import Link from "next/link";
import XlmCheckoutModal from "./XlmCheckoutModal";
import {
  SUBSCRIPTION_PLANS,
  findPlanByName,
  planPrice,
  planPriceXlm,
  planRelation,
  type BillingInterval,
  type SubscriptionPlan,
} from "@/config/plans";
import {
  cancelSubscription,
  changeSubscriptionPlan,
  resumeSubscription,
  type Subscription,
} from "@/services/billingService";

interface PlanManagerProps {
  subscription: Subscription;
  onChange: (subscription: Subscription) => void;
  /** False when the figures are sample data, so no action can take effect. */
  isLive: boolean;
}

const BUTTON =
  "rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";
const PRIMARY = `${BUTTON} bg-primary text-white hover:bg-primary/90`;
const SECONDARY = `${BUTTON} border border-gray-300 text-gray-700 hover:border-primary dark:border-white/10 dark:text-gray-300`;

interface Checkout {
  plan: SubscriptionPlan;
  interval: BillingInterval;
}

export default function PlanManager({ subscription, onChange, isLive }: PlanManagerProps) {
  const currentPlan = findPlanByName(subscription.planName);
  const isCanceled = subscription.status === "canceled";

  const [interval, setBillingInterval] = useState<BillingInterval>(subscription.interval);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  // Set once funds are sent and cleared when the plan is active, so that the
  // user is not invited to pay a second time in between.
  const [pendingTxHash, setPendingTxHash] = useState<string | null>(null);

  const disabled = !isLive || busy || pendingTxHash !== null;

  const run = async (action: () => Promise<Subscription>, success: string) => {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      onChange(await action());
      setMessage(success);
      setConfirmingCancel(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The change could not be made.");
    } finally {
      setBusy(false);
    }
  };

  const activate = async (txHash: string) => {
    if (!checkout) return;
    onChange(
      await changeSubscriptionPlan({
        planId: checkout.plan.id,
        interval: checkout.interval,
        paymentTxHash: txHash,
      }),
    );
    setPendingTxHash(null);
  };

  const canCancel = !!currentPlan && currentPlan.monthlyUsd > 0 && !isCanceled;

  return (
    <section
      id="plan-options"
      aria-labelledby="plan-options-heading"
      className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-darkblue"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="plan-options-heading" className="text-lg font-bold text-gray-900 dark:text-white">
          Plan options
        </h2>
        <div role="group" aria-label="Billing interval" className="flex gap-1">
          {(["month", "year"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={interval === option}
              onClick={() => setBillingInterval(option)}
              className={interval === option ? PRIMARY : SECONDARY}
            >
              {option === "month" ? "Monthly" : "Yearly"}
            </button>
          ))}
        </div>
      </div>

      {!isLive && (
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400" data-testid="actions-disabled">
          Plan changes and payments are turned off until the billing API is available.
        </p>
      )}
      {message && (
        <p role="status" className="mt-3 text-sm text-green-700 dark:text-green-400">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {pendingTxHash && !checkout && (
        <p role="alert" className="mt-3 break-all text-sm text-yellow-700 dark:text-yellow-300">
          A payment is awaiting activation. Do not pay again. Contact support with transaction{" "}
          {pendingTxHash}.
        </p>
      )}

      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SUBSCRIPTION_PLANS.map((plan) => {
          const relation = planRelation(plan, currentPlan);
          const resubscribe = relation === "current" && isCanceled && plan.monthlyUsd > 0;
          const needsPayment = (relation === "upgrade" && plan.monthlyXlm > 0) || resubscribe;

          return (
            <li
              key={plan.id}
              data-testid={`plan-option-${plan.id}`}
              className="flex flex-col gap-3 rounded-xl border border-gray-200 p-4 dark:border-white/10"
            >
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white">{plan.name}</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  ${planPrice(plan, interval)} / {interval}
                  {plan.monthlyXlm > 0 && ` or ${planPriceXlm(plan, interval)} XLM`}
                </p>
              </div>
              <div className="mt-auto">
                {plan.contactSalesOnly && relation !== "current" ? (
                  <Link href="/contact" className={`${SECONDARY} block text-center`}>
                    Contact sales
                  </Link>
                ) : (
                  <button
                    type="button"
                    className={`${needsPayment ? PRIMARY : SECONDARY} w-full`}
                    disabled={disabled || (relation === "current" && !resubscribe)}
                    onClick={() =>
                      needsPayment
                        ? setCheckout({ plan, interval })
                        : run(
                            () => changeSubscriptionPlan({ planId: plan.id, interval }),
                            `Your plan will change to ${plan.name}.`,
                          )
                    }
                  >
                    {resubscribe
                      ? "Resubscribe"
                      : relation === "current"
                        ? "Current plan"
                        : relation === "upgrade"
                          ? "Upgrade"
                          : "Downgrade"}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-5 border-t border-gray-200 pt-4 dark:border-white/10">
        {subscription.cancelAtPeriodEnd ? (
          <button
            type="button"
            className={SECONDARY}
            disabled={disabled}
            onClick={() => run(() => resumeSubscription(), "Auto-renewal is back on.")}
          >
            Resume subscription
          </button>
        ) : confirmingCancel ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-gray-700 dark:text-gray-300">
              Cancel your {subscription.planName} plan? It stays active until the period ends.
            </p>
            <button
              type="button"
              className={`${BUTTON} bg-red-600 text-white hover:bg-red-700`}
              disabled={disabled}
              onClick={() =>
                run(() => cancelSubscription(), "Your subscription will end with this period.")
              }
            >
              Yes, cancel
            </button>
            <button type="button" className={SECONDARY} onClick={() => setConfirmingCancel(false)}>
              Keep my plan
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={SECONDARY}
            disabled={disabled || !canCancel}
            onClick={() => setConfirmingCancel(true)}
          >
            Cancel subscription
          </button>
        )}
      </div>

      {checkout && (
        <XlmCheckoutModal
          plan={checkout.plan}
          interval={checkout.interval}
          onClose={() => setCheckout(null)}
          onPaymentSent={setPendingTxHash}
          onActivate={activate}
        />
      )}
    </section>
  );
}
