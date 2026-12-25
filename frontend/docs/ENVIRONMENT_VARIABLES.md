
# Frontend Environment Variables and Secrets

This document describes the StellarProof frontend's local `.env.example`, the environment variables read by frontend code, how to configure them on Vercel, and the rules for handling secrets.

## 1. Local Environment File Setup

The frontend provides a committed template:

```text
frontend/.env.example
```

Create a local environment file from it:

```bash
cp frontend/.env.example frontend/.env.local
```

On Windows PowerShell:

```powershell
Copy-Item frontend/.env.example frontend/.env.local
```

Next.js loads `frontend/.env.local` automatically. Restart the development server after changing environment variables. `frontend/.gitignore` ignores `.env*` except `!.env.example`; never commit `.env.local` or any file containing real credentials. Use placeholders in documentation and in `.env.example`.

`backend/.env.example` is a separate template for the Express backend and is not read by the Next.js frontend.

## 2. Variables Declared in `frontend/.env.example`

The `.env.example` file declares the following 11 variables. Values shown here are the safe development examples or placeholders from that file, not production credentials.

### 2.1 Backend API

| Variable | Example / placeholder | Required? | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000` | Required for backend-dependent features | Base URL of the StellarProof backend API. Used by the search page, billing dashboard (`GET /api/v1/users/me/subscription`, `GET /api/v1/users/me/invoices`), auth, KMS, webhooks, metrics, and API-key services. Defaults to `http://localhost:4000` when unset (`services/billingService.ts`, `services/auth.ts`, and others) |

### 2.2 Stellar Network and Soroban

| Variable | Example / placeholder | Required? | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_STELLAR_NETWORK` | `testnet` | Optional | Expected Stellar network (`mainnet`, `testnet`, or `futurenet`); defaults to `testnet` when unset or invalid (`config/network.ts`) |
| `NEXT_PUBLIC_VITE_HORIZON_URL` | `https://horizon-testnet.stellar.org` | Optional | Horizon endpoint used by wallet, Horizon, staking, verification, and XLM payment flows |
| `NEXT_PUBLIC_VITE_NETWORK_PASSPHRASE` | `"Test SDF Network ; September 2015"` | Optional | Stellar network passphrase used by transaction signing and network configuration; falls back to Testnet passphrase when unset |
| `NEXT_PUBLIC_VITE_SOROBAN_CONTRACT_ID` | *(blank)* | Required for provenance contract interactions | Soroban provenance contract ID |
| `NEXT_PUBLIC_VITE_SOROBAN_RPC_URL` | `https://soroban-testnet.stellar.org` | Required for the corresponding RPC interactions | Soroban RPC endpoint used by frontend verification hooks and services |
| `NEXT_PUBLIC_VITE_GOVERNANCE_CONTRACT_ID` | *(blank)* | Required for governance voting | Soroban governance contract ID for XLM-weighted votes via Freighter |
| `NEXT_PUBLIC_VITE_REGISTRY_CONTRACT_ID` | *(blank)* | Required for registry staking | Soroban registry contract ID for Oracle staking and collateral UI |

The `NEXT_PUBLIC_VITE_` prefix is a naming convention in this codebase, **not** a privacy boundary: every variable starting with `NEXT_PUBLIC_` is exposed to browser code by Next.js.

### 2.3 Stripe and Checkout

| Variable | Example / placeholder | Scope | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | *(blank)* | Public (browser) | Stripe publishable key used by `app/checkout/fiat/stripe-client.ts` to mount Stripe.js `<PaymentElement>`. Get a `pk_test_...` key for non-production use. When unset, the checkout page renders a configuration notice instead of a payment form |
| `STRIPE_SECRET_KEY` | *(blank)* | Server-only | Stripe secret key (`sk_test_...` in test mode) read only by `lib/checkout/stripe-server.ts` for route handlers under `app/api/checkout/`. Never prefix with `NEXT_PUBLIC_` and never import into a client component |
| `NEXT_PUBLIC_CHECKOUT_MERCHANT_ADDRESS` | *(blank)* | Public (browser) | Platform Stellar public address that receives XLM subscription payments (`services/xlmPaymentService.ts`, `components/checkout/XLMCheckoutModal.tsx`) |

`frontend/.env.example` documents an important availability constraint: `/api/checkout/*` **fails closed with HTTP 503 when `NODE_ENV=production`**, because `frontend/lib/checkout/availability.ts` has no server-side authentication (`isCheckoutAuthConfigured()` returns `false`). Setting the two Stripe keys is therefore not sufficient to enable card checkout in production. The flow works in development against Stripe test keys. `isCheckoutAuthConfigured()` is the single intended seam to change once real server-side authentication exists; this is **not yet implemented**.

## 3. Example Local Configuration

Safe development values from `frontend/.env.example`, with empty fields for values you must supply yourself:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_STELLAR_NETWORK=testnet

NEXT_PUBLIC_VITE_HORIZON_URL=https://horizon-testnet.stellar.org
NEXT_PUBLIC_VITE_NETWORK_PASSPHRASE="Test SDF Network ; September 2015"
NEXT_PUBLIC_VITE_SOROBAN_CONTRACT_ID=
NEXT_PUBLIC_VITE_SOROBAN_RPC_URL=https://soroban-testnet.stellar.org
NEXT_PUBLIC_VITE_GOVERNANCE_CONTRACT_ID=
NEXT_PUBLIC_VITE_REGISTRY_CONTRACT_ID=

NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_SECRET_KEY=
NEXT_PUBLIC_CHECKOUT_MERCHANT_ADDRESS=
```

Replace empty contract IDs with deployed values for the features you want to test. Use your own test keys; never paste real secret keys into `.env.example` or documentation.

## 4. Additional Variables Read by Frontend Code (Not in `.env.example`)

These variables are referenced in frontend source but are **not declared in `frontend/.env.example`**. Add them to your local `.env.local` or Vercel project settings only if you need the relevant feature.

| Variable | Scope | Where it is read | Behavior |
|---|---|---|---|
| `SOROBAN_RPC_URL` | Server-only | `app/api/rpc/route.ts` | Upstream JSON-RPC endpoint for the same-origin `/api/rpc` proxy; when unset or invalid, the route returns HTTP 503 `"Soroban RPC is not configured"` |
| `NEXT_PUBLIC_NETWORK_BYPASS` | Public | `config/network.ts` | Set to `true` to suppress the wrong-network warning |
| `NEXT_PUBLIC_MOCK_WALLET` | Public | `services/horizonService.ts`, `services/wallet.ts` | Set to `true` to enable mock wallet behavior for local development and testing |
| `NEXT_PUBLIC_SOROBAN_RPC_FALLBACKS` | Public | `services/rpcWrapper.ts` | Comma-separated fallback RPC endpoints |
| `NEXT_PUBLIC_PINATA_JWT` | Public | `services/ipfsService.ts` | Pinata JWT sent as `Authorization: Bearer <token>` from browser uploads; missing value disables the upload with a generic configuration error. See [Frontend Security Best Practices](./FRONTEND-SECURITY.md) |
| `NEXT_PUBLIC_APP_URL` | Public | `services/certificate.ts` | Public app origin used in share links; defaults to `https://stellarproof.app` |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET`, `NEXT_PUBLIC_CLOUDINARY_API_KEY`, `NEXT_PUBLIC_IPFS_GATEWAY` | Public | `services/cloudinaryFallback.ts` | Optional Cloudinary / IPFS gateway fallback configuration |
| `CYPRESS_BASE_URL` | Local test tool | `cypress.config.ts` | Base URL for Cypress E2E runs; defaults to `http://localhost:3000` |

`frontend/lib/checkout/__tests__/availability.test.ts` mentions `CHECKOUT_ALLOW_UNAUTHENTICATED` and `CHECKOUT_ENABLED`, but those are deliberately ignored test fixtures; `lib/checkout/availability.ts` does not read them.

## 5. Vercel Environment Variables

There is no committed Vercel environment configuration file (`vercel.json` at the repository root only contains `{ "github": { "enabled": true, "silent": true } }`). Configure variables in the Vercel project's Environment Variables settings for the appropriate environments (Production, Preview, Development), as described in [Vercel Deployment](./VERCEL-DEPLOYMENT.md).

| Scope on Vercel | Variables | Notes |
|---|---|---|
| Browser-exposed (`NEXT_PUBLIC_`) | All `NEXT_PUBLIC_*` variables from sections 2–4 | Inlined into the client bundle at build time. Public endpoints, contract IDs, network passphrases, the Stripe **publishable** key, and the platform's **public** Stellar address are appropriate here; secrets are not |
| Server-only (no prefix) | `STRIPE_SECRET_KEY`, `SOROBAN_RPC_URL` | Available only to server-side code such as route handlers (`app/api/checkout/*`, `app/api/rpc/route.ts`). Never prefix with `NEXT_PUBLIC_` |

Environment-scoping guidance for production deployments:

- Set `NEXT_PUBLIC_API_URL` to the production backend URL rather than `http://localhost:4000`; set `NEXT_PUBLIC_STELLAR_NETWORK` to the intended network (for example, `mainnet`).
- Provide deployed contract IDs for any contract-dependent pages you expose.
- Set server-only `STRIPE_SECRET_KEY` and `SOROBAN_RPC_URL` in Vercel's encrypted environment settings; do not put them in `frontend/.env.example`, `vercel.json`, or application source.
- Remember that `NODE_ENV` is managed by the Next.js/Vercel runtime. Production builds trigger the checkout fail-closed gate in `frontend/lib/checkout/availability.ts` regardless of which Stripe variables are set.
- `.context/ROADMAP.md` lists "Secrets management configured (AWS Secrets Manager or Vercel Env Vars) instead of `.env` files" as an unchecked production-readiness item, so a managed secrets strategy is **not yet implemented** beyond Vercel's environment variable settings.

## 6. Secrets Handling Rules

- Only `NEXT_PUBLIC_` variables reach the browser. Never put private keys, seed phrases, database credentials, `STRIPE_SECRET_KEY`, or confidential service tokens in them.
- `STRIPE_SECRET_KEY` is read in `lib/checkout/stripe-server.ts`, which throws if executed in a browser-like environment (`typeof window !== "undefined"`) and is imported only by route handlers under `app/api/checkout/`.
- `SOROBAN_RPC_URL` is read only by the server-side route `app/api/rpc/route.ts`, which redacts the endpoint URL and host from RPC result strings before returning them.
- `NEXT_PUBLIC_PINATA_JWT` is a counter-example currently present in `services/ipfsService.ts`: it is a bearer token shipped to the browser through a `NEXT_PUBLIC_` variable. Moving Pinata pinning behind a server endpoint is a **recommendation and is not yet implemented**.
- Use `.env.local` locally and Vercel environment settings for deployments. Keep values in `.env.example` as examples or placeholders only.

## 7. Environment Variable Maintenance

When introducing a new frontend environment variable:

1. Add it to `frontend/.env.example` with a comment describing its purpose.
2. Specify whether it is public (`NEXT_PUBLIC_`) or server-only, and whether it is required or optional.
3. Document it in this reference and, if relevant, in [Vercel Deployment](./VERCEL-DEPLOYMENT.md).
4. Provide a safe example value or blank placeholder; never add real secrets or production credentials.
5. Ensure the implementation handles missing optional values safely.

## 8. Related Documentation

- [Getting Started](./GETTING_STARTED.md)
- [Vercel Deployment](./VERCEL-DEPLOYMENT.md)
- [Frontend Security Best Practices](./FRONTEND-SECURITY.md)
- [Project Directory Structure](./DIRECTORY_STRUCTURE.md)
- [Next.js App Router Structure](./APP_ROUTER.md)
