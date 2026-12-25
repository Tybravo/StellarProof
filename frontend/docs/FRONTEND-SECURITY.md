
# Frontend Security Best Practices

This document describes the sanitization, Content Security Policy (CSP), and client-side secrets handling that the StellarProof frontend actually implements today, plus the gaps that remain. Recommendations labeled **Not yet implemented** are not present in the codebase.

## 1. Sanitization and Input Validation

### 1.1 HTML and markup

The frontend has **no general HTML sanitization library** (no DOMPurify or equivalent in `frontend/package.json`). There is exactly one `dangerouslySetInnerHTML` call in the frontend: `frontend/app/layout.tsx` injects a **static, hardcoded** inline script that reads `localStorage.getItem('stellarproof-theme')` and toggles the `dark` class and `data-theme` attribute. No user-supplied or API-supplied text is interpolated into that HTML string.

### 1.2 API and RPC boundary

`frontend/app/api/rpc/route.ts` implements several boundaries on the same-origin Soroban RPC proxy:

- Allowlist of 11 JSON-RPC methods (`getHealth`, `getNetwork`, `getLatestLedger`, `getLedgerEntries`, `getTransaction`, `sendTransaction`, `simulateTransaction`, `getEvents`, `getFeeStats`, `getVersionInfo`, `getLedgers`).
- Request body limit of 1 MB (`MAX_REQUEST_BYTES`) and response body limit of 8 MB (`MAX_RESPONSE_BYTES`), enforced while streaming.
- Validation of `jsonrpc: "2.0"`, `method`, `id`, and `params` shapes before forwarding.
- Upstream fetch with `redirect: 'error'`, `cache: 'no-store'`, and `AbortSignal.timeout(15000)`.
- Validation of the upstream response envelope, with generic client-facing error messages (for example, `Soroban RPC request failed`).
- Result string redaction: `JSON.stringify(rpc.result).replaceAll(endpoint.href, '[redacted]').replaceAll(endpoint.host, '[redacted]')` before `JSON.parse`, so diagnostic strings do not leak the configured RPC endpoint URL or host.
- `Cache-Control: no-store` on responses.

This is endpoint redaction and request validation, **not HTML sanitization**.

### 1.3 Data normalization before rendering

- `frontend/services/billingService.ts`: `toPaymentMethod()` accepts only `card`, `bank_transfer`, or `crypto`, and keeps `last4` only when it matches `/^\d{4}$/`, so a full account number from the backend cannot appear on screen. `toInvoiceStatus()` restricts statuses to `paid`, `pending`, or `overdue`, and `toIso()` normalizes timestamps.
- `frontend/components/billing/DownloadInvoiceButton.tsx`: `invoiceFilename()` replaces any character outside `[A-Za-z0-9._-]` in the API-supplied `invoice.id` with `_` before appending `.pdf`, and `downloadInvoicePdf()` checks that the generated Blob begins with `%PDF-` before triggering a download.
- Form input validation uses Zod with `@hookform/resolvers/zod`, for example `frontend/utils/authSchemas.ts` (email format and password rules), `frontend/features/verification/schemas/manifest.schema.ts` (length and semantic-version rules), `frontend/app/contact/page.tsx`, `frontend/app/dashboard/developer/webhooks/page.tsx`, `frontend/components/auth/LoginForm.tsx`, and `frontend/components/auth/RegisterForm.tsx`.

### 1.4 Backend-side sanitization (supporting context)

`backend/src/services/manifest.service.ts` `sanitizePayload()` recursively strips `<...>` tags (`replace(/<[^>]*>?/gm, '')`) and truncates strings to 1000 characters before saving dynamic manifest metadata. This runs on the Express backend, not in the browser.

**Not yet implemented:** a client-side HTML sanitizer for rendering untrusted HTML, if such rendering is introduced in the future.

## 2. Content Security Policy (CSP)

### 2.1 Current state

The Next.js frontend **does not define a CSP**:

- `frontend/next.config.ts` sets only `devIndicators: false` and `images.remotePatterns`; it has no `headers()` entry and no `Content-Security-Policy`.
- Root `vercel.json` contains only `{ "github": { "enabled": true, "silent": true } }`; it defines no `headers`.
- `frontend/app/layout.tsx` contains no CSP `<meta http-equiv>` tag, and there is no `frontend/middleware.ts`.

Note that `frontend/app/layout.tsx` embeds an inline theme script via `dangerouslySetInnerHTML`, so a strict CSP without an inline-script allowance (`'unsafe-inline'`, a hash, or a nonce) would block the theme initialization script.

### 2.2 Backend security headers

`backend/src/app.ts` mounts `helmet()` on the Express application, with the comment "Sets Content-Security-Policy, X-Frame-Options, HSTS, etc." These headers apply to **backend API responses only**, not to pages served by the Next.js frontend. The Helmet CSP is used with defaults; there is no custom CSP policy in the repository. `backend/src/config/security.ts` additionally configures CORS restricted to `CORS_ALLOWED_ORIGINS` / `CORS_ORIGIN` and rate limiting for `/api/v1`.

**Not yet implemented:** a frontend CSP via `next.config.ts` `headers()`, `vercel.json` `headers`, or middleware, and CSP-based allowances for the inline theme script. See [Vercel Deployment](./VERCEL-DEPLOYMENT.md).

## 3. Secrets Handling in the Client

### 3.1 Public vs server-only environment variables

Next.js exposes any variable prefixed with `NEXT_PUBLIC_` to browser code. The frontend's public values are endpoints, network identifiers, contract IDs, the Stripe **publishable** key (`frontend/app/checkout/fiat/stripe-client.ts`), and the platform's **public** Stellar address (`frontend/services/xlmPaymentService.ts`). See [Environment Variables](./ENVIRONMENT_VARIABLES.md) for the full list.

Server-only secrets stay without the `NEXT_PUBLIC_` prefix and are confined to server code:

| Secret | Server-only consumer | Protection in code |
|---|---|---|
| `STRIPE_SECRET_KEY` | `frontend/lib/checkout/stripe-server.ts`, imported only by route handlers under `frontend/app/api/checkout/` | `getStripeServerClient()` throws if `typeof window !== "undefined"` and throws `StripeNotConfiguredError` when missing |
| `SOROBAN_RPC_URL` | `frontend/app/api/rpc/route.ts` | Read only in the server route; endpoint URL and host are redacted from returned results; returns 503 when unset |

Checkout route handlers `frontend/app/api/checkout/payment-intent/route.ts` and `frontend/app/api/checkout/payment-intent/status/route.ts` declare `runtime = "nodejs"` for the Stripe Node SDK.

`frontend/.gitignore` ignores `.env*` except `!.env.example`; no `.env.local` or real secret values are committed.

### 3.2 Client-side session token

`frontend/services/session.ts` stores the backend JWT in `localStorage` under `stellarproof_auth`, checks its `exp` claim on load, and clears it on logout or expiry (`frontend/app/context/AuthContext.tsx`). `frontend/services/billingService.ts` `getAuthToken()` reads that same key and forwards `Authorization: Bearer <token>` to billing endpoints. The code comments in `session.ts` explicitly note that browser storage is readable by any script on the page.

**Not yet implemented:** replacing `localStorage` session tokens with `HttpOnly` cookies, or moving session handling behind a server-side session.

### 3.3 Payment secrets and checkout guards

- `POST /api/checkout/payment-intent` returns Stripe's `clientSecret` to the browser so `StripeCheckoutForm` can mount Stripe Elements. The payable amount is resolved server-side from `frontend/lib/checkout/plans.ts` using `planId` and `billingPeriod`; the client cannot set the price. A server-derived idempotency key (`frontend/lib/checkout/order-identity.ts`) prevents duplicate PaymentIntents and refuses already-settled orders.
- `POST /api/checkout/payment-intent/status` re-reads the PaymentIntent from Stripe rather than trusting `stripe.confirmPayment()` in the browser. It requires the caller's `clientSecret` and compares it to Stripe's value with a constant-time-ish `secretsMatch()` function before reporting `paid: true`.
- `frontend/lib/checkout/availability.ts` hard-codes `isCheckoutAuthConfigured()` to `false`, so both checkout routes return HTTP 503 when `NODE_ENV === "production"`. This fail-closed gate exists because there is no server-side authentication to attribute payments to a verified customer.
- `frontend/lib/checkout/rate-limit.ts` provides best-effort fixed-window in-memory limits (8 creates and 30 status checks per 60 seconds per requester key). Its comments state that counters are per server instance, are not shared across serverless instances, and are **not a security boundary**; a durable limiter or WAF rule is **not yet implemented**.

### 3.4 Existing client-exposed bearer token

`frontend/services/ipfsService.ts` reads `NEXT_PUBLIC_PINATA_JWT` and sends `Authorization: Bearer <PINATA_JWT>` to `https://api.pinata.cloud/pinning/pinFileToIPFS` directly from the browser. Because of the `NEXT_PUBLIC_` prefix, this JWT is included in the client bundle. If a privileged Pinata key is used, it is effectively public.

**Not yet implemented (recommendation):** proxy Pinata uploads through a server endpoint so the Pinata JWT stays server-only, and scope any browser-visible key minimally.

### 3.5 Development-only tooling

`frontend/components/dev/DebugPanel.tsx` returns `null` when `process.env.NODE_ENV === 'production'` and registers its `Ctrl+Shift+D` shortcut only outside production.

## 4. Recommended Practices for Contributors

1. Keep secrets out of `NEXT_PUBLIC_` variables and out of client components; place server-only reads in route handlers or server modules, following `lib/checkout/stripe-server.ts`.
2. Never add user-controlled strings to `dangerouslySetInnerHTML`; validate inputs with Zod and normalize API data before display as in `services/billingService.ts`.
3. Keep redaction and generic error responses at API boundaries, as in `app/api/rpc/route.ts`.
4. Treat `localStorage` as script-readable and never store a long-lived privileged secret there.
5. When adding a Vercel `headers()` or CSP policy, account for the inline theme script in `app/layout.tsx` and `images.remotePatterns` in `next.config.ts`.

## 5. Related Documentation

- [Environment Variables](./ENVIRONMENT_VARIABLES.md)
- [Vercel Deployment](./VERCEL-DEPLOYMENT.md)
- [Billing History and Invoices UI](./BILLING-HISTORY-AND-INVOICES.md)
- [Build and Run Guide](./BUILD-AND-RUN.md)
