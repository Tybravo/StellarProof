# Frontend Billing and Subscription Integration

This document explains how pricing tiers, subscription plans, billing intervals, plan selection, and subscription management work in the StellarProof frontend.

It covers the pricing page, subscription configuration, billing dashboard, and the integration between the frontend and backend billing APIs.

## 1. Overview

The frontend provides subscription and pricing functionality through the following areas:

| Area | Location | Responsibility |
|---|---|---|
| Pricing page | `app/pricing/page.tsx` | Displays subscription plans and pricing preferences |
| Plan configuration | `config/plans.ts` | Defines subscription tiers, prices, and features |
| Pricing components | `components/pricing/PricingTiers.tsx` | Displays subscription pricing cards |
| Billing dashboard | `app/dashboard/billing/page.tsx` | Displays subscription and billing information |
| Plan management | `components/billing/PlanManager.tsx` | Handles subscription changes |
| Billing service | `services/billingService.ts` | Communicates with backend billing endpoints |
| XLM checkout | `components/billing/XlmCheckoutModal.tsx` | Handles wallet-based subscription payments |

## 2. Subscription Plan Configuration

The subscription catalogue is maintained in:

`frontend/config/plans.ts`

The `SUBSCRIPTION_PLANS` array defines the available subscription tiers.

Each plan contains:

- `id`: Unique plan identifier.
- `name`: Display name.
- `rank`: Used to determine whether a plan is an upgrade or downgrade.
- `description`: Short plan description.
- `monthlyUsd`: Monthly USD price.
- `yearlyUsd`: Yearly USD price.
- `monthlyXlm`: Monthly XLM price.
- `yearlyXlm`: Yearly XLM price.
- `verificationsIncluded`: Number of included verifications.
- `features`: Features displayed to customers.
- `contactSalesOnly`: Indicates whether a plan requires sales assistance.

### Available subscription tiers

The current configuration contains four plans.

| Plan | Monthly USD | Yearly USD | Monthly XLM | Yearly XLM |
|---|---:|---:|---:|---:|
| Free | $0 | $0 | 0 | 0 |
| Personal | $9 | $90 | 50 | 500 |
| Business | $29 | $290 | 150 | 1,500 |
| Enterprise | $99 | $990 | 500 | 5,000 |

Yearly pricing represents ten monthly payments, effectively providing two months free compared with twelve monthly payments.

### Verification quotas

The current plan configuration defines:

| Plan | Included verifications |
|---|---|
| Free | 3 per monthly period |
| Personal | Unlimited |
| Business | Unlimited |
| Enterprise | Unlimited |

A `null` value for `verificationsIncluded` represents unlimited usage.

The configured plan catalogue is the source of truth for frontend plan descriptions and displayed quotas.

## 3. Pricing Page

The pricing page is implemented in:

`frontend/app/pricing/page.tsx`

It provides the following functionality:

- Displays available subscription tiers.
- Allows visitors to compare subscription plans.
- Supports monthly and yearly billing selections.
- Supports USD and XLM price displays.
- Displays plan features and pricing information.
- Provides a pricing preference selection interface.

The billing period and currency selections determine the prices displayed in the pricing components.

The pricing page uses:

- `PricingTiers`
- `PricingTable`
- `SUBSCRIPTION_PLANS`
- `priceFor()`
- `formatPrice()`

### Billing period selection

The pricing interface supports:

- Monthly billing.
- Yearly billing.

Changing the selected billing period updates the displayed prices and applicable yearly savings.

### Currency selection

The pricing components support:

- USD.
- XLM.

The selected currency determines which configured price is displayed.

## 4. Plan Selection and Gating

The pricing interface allows visitors to explore available plans.

Subscription management is handled separately through the billing dashboard.

The `PlanManager` component is responsible for:

- Identifying the current subscription plan.
- Comparing available plans.
- Determining whether a selected plan represents an upgrade or downgrade.
- Selecting the billing interval.
- Initiating XLM checkout for paid plan changes.
- Handling subscription cancellation.
- Handling subscription resumption.

### Upgrade and downgrade determination

The `planRelation()` helper in `config/plans.ts` compares the ranking of the selected plan against the current plan.

The result can be:

- `current`
- `upgrade`
- `downgrade`

A higher plan rank represents an upgrade.

A lower plan rank represents a downgrade.

### Enterprise plan restrictions

The Enterprise plan is configured with:

`contactSalesOnly: true`

It is a sales-assisted plan and cannot be switched to through the dashboard's ordinary self-service plan-changing flow.

### Billing data availability

The billing dashboard distinguishes between live billing information and sample data.

When the backend billing API is unavailable, subscription and invoice retrieval can fall back to sample data.

The `PlanManager` receives an `isLive` property.

When billing information comes from sample data:

- Plan-changing actions are disabled.
- Payment actions are disabled.
- Subscription information remains available for display.

This prevents sample billing information from being mistaken for a real subscription.

**Important:** Frontend visibility and disabled buttons are user-interface safeguards, not substitutes for backend authorization and plan-entitlement enforcement.

## 5. Subscription Management

The subscription management interface is implemented in:

`frontend/components/billing/PlanManager.tsx`

The component supports:

- Changing the billing interval.
- Selecting another subscription plan.
- Initiating XLM payments for plan changes.
- Cancelling a subscription.
- Resuming a cancelled subscription.
- Displaying operation success and failure messages.

### Subscription change flow

The general flow is:

1. Retrieve the current subscription.
2. Identify the current plan.
3. Select a new plan.
4. Select the monthly or yearly billing interval.
5. Initiate checkout where payment is required.
6. Submit the payment transaction reference to the billing service.
7. Update the subscription after the backend accepts the change.
8. Refresh the displayed subscription information.

The frontend does not consider a selected plan active merely because the user clicked a plan-selection button.

The billing service must successfully process the requested subscription change.

## 6. Backend Billing Integration

Billing communication is implemented in:

`frontend/services/billingService.ts`

The backend base URL is configured through:

`NEXT_PUBLIC_API_URL`

The default development URL is:

`http://localhost:4000`

The service uses the following endpoints.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/users/me/subscription` | Retrieves the current subscription |
| GET | `/api/v1/users/me/invoices` | Retrieves billing history |
| PUT | `/api/v1/users/me/subscription` | Changes the subscription plan |
| POST | `/api/v1/users/me/subscription/cancel` | Cancels the subscription |
| POST | `/api/v1/users/me/subscription/resume` | Resumes the subscription |

### Authentication

When an authentication token is available, the billing service forwards it through the HTTP Authorization header:

`Authorization: Bearer <token>`

The token is retrieved from the `stellarproof_auth` local storage entry.

Unauthenticated or unsuccessful billing retrieval requests can fall back to sample data.

Write operations do not silently fall back to sample data. They report errors when the requested operation fails.

## 7. Billing Dashboard

The billing dashboard is located at:

`frontend/app/dashboard/billing/page.tsx`

It displays:

- Current subscription plan.
- Subscription status.
- Subscription price.
- Billing interval.
- Renewal date.
- Verification usage.
- Included verification quota.
- Billing history.
- Invoice information.
- Available subscription management actions.

The dashboard supports the following subscription statuses:

- Active.
- Trialing.
- Past due.
- Canceled.

### Usage display

The dashboard reads:

- `verificationsUsed`
- `verificationsIncluded`

When the included verification value is `null`, usage is displayed as unlimited.

Otherwise, usage is displayed as the number of completed verifications against the included quota.

## 8. Fiat and XLM Payment Options

StellarProof contains separate checkout implementations.

### XLM payments

XLM subscription payments are handled through:

`components/billing/XlmCheckoutModal.tsx`

The integration uses Freighter and the Stellar SDK.

It supports wallet connection, payment review, transaction signing, submission, and subsequent plan activation.

See:

`frontend/docs/XLM-PAYMENT-CHECKOUT.md`

### Fiat payments

Fiat checkout uses Stripe Elements and PaymentIntents.

The implementation is located in:

- `components/billing/StripeCheckoutForm.tsx`
- `app/checkout/fiat/FiatPaymentForm.tsx`
- `app/api/checkout/payment-intent/route.ts`

See:

`frontend/docs/STRIPE-FIAT-CHECKOUT.md`

The fiat checkout plan catalogue is maintained separately in:

`frontend/lib/checkout/plans.ts`

It is important to keep this catalogue consistent with the subscription pricing configuration.

## 9. Important Implementation Considerations

- Do not calculate authoritative payment amounts in the browser.
- Do not treat a pricing preference as an active subscription.
- Do not enable plan-changing actions when billing data is sample data.
- Do not treat a successful wallet transaction submission as proof that the backend activated a subscription.
- Do not assume that frontend plan visibility enforces backend feature permissions.
- Keep plan identifiers consistent between the frontend and backend.
- Keep USD and XLM prices synchronized across their respective checkout configurations.

## 10. Related Source Files

| File | Responsibility |
|---|---|
| `config/plans.ts` | Subscription plan definitions |
| `app/pricing/page.tsx` | Pricing page |
| `components/pricing/PricingTiers.tsx` | Pricing cards |
| `components/billing/PlanManager.tsx` | Subscription management |
| `services/billingService.ts` | Billing API integration |
| `app/dashboard/billing/page.tsx` | Billing dashboard |
| `components/billing/XlmCheckoutModal.tsx` | XLM subscription checkout |
| `lib/checkout/plans.ts` | Stripe checkout plan catalogue |

This separation keeps pricing presentation, subscription management, billing API communication, and payment processing independently maintainable.
