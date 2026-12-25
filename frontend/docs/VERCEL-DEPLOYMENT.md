
# Frontend Vercel Deployment Guide

This document describes what the repository currently configures for Vercel and how the frontend maps to Vercel project settings (import, root directory, build settings, and environment variables).

## 1. What Is Configured in the Repository

| File | Current configuration |
|---|---|
| `vercel.json` (repository root) | Only `{ "github": { "enabled": true, "silent": true } }`. It declares no `builds`, `routes`, `headers`, `rewrites`, `installCommand`, `buildCommand`, or `outputDirectory` |
| `frontend/next.config.ts` | Sets `devIndicators: false` and `images.remotePatterns` for `https://images.unsplash.com` and `https://picsum.photos`. No `basePath`, `assetPrefix`, `distDir`, `rewrites`, or custom `headers()` |
| `frontend/package.json` | Next.js app package named `web` (`next` `16.1.6`), with scripts `dev`, `build`, `start`, `lint`, `test`, `test:watch`, `e2e`, `e2e:open` |
| `package.json` (root) | `packageManager: pnpm@10.18.2`; scripts `check:frontend` (`pnpm --filter web lint`) and `build:frontend` (`pnpm --filter web build`) |
| `pnpm-workspace.yaml` | Declares workspaces including `frontend` |
| `frontend/README.md` | Points to the Vercel Platform for deploying the Next.js app |
| `frontend/.gitignore` | Ignores `.vercel`, `.next/`, `.env*`, and `!.env.example` |
| `.github/workflows/ci.yml` | On pushes and PRs to `main`: Node.js 20, pnpm `10.18.2`, `pnpm install --frozen-lockfile`, backend build, `pnpm --filter web run lint`, `pnpm --filter web run build`, and Rust contract builds |

There is no `frontend/vercel.json` and no committed Vercel project configuration for root directory, build command, or output directory. The Vercel project settings in sections 3–4 are **recommendations derived from the workspace scripts and CI; they are not yet implemented as repository configuration**.

## 2. Import the Project

1. Import the StellarProof Git repository in Vercel (the root `vercel.json` enables the Vercel GitHub integration with `"silent": true`).
2. Select the repository containing the pnpm monorepo. Do not import a single subdirectory as a separate Git repository; the workspace lockfile `pnpm-lock.yaml` is at the repository root.
3. The Next.js application is the `web` package in `frontend/`, declared in `pnpm-workspace.yaml`.

## 3. Root Directory

The Next.js app lives in `frontend/`:

```text
StellarProof/
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── vercel.json
└── frontend/
    ├── .env.example
    ├── next.config.ts
    ├── package.json
    └── app/
```

**Recommended (not yet configured in `vercel.json`):** set the Vercel project's **Root Directory** to `frontend`, because `frontend/package.json` contains the `next build` script and `frontend/next.config.ts` is the Next.js configuration.

Because dependencies are installed from the root pnpm workspace with `pnpm install --frozen-lockfile` in CI, verify how the chosen Root Directory affects dependency installation: the lockfile is at the repository root, not inside `frontend/`. If installation fails when Root Directory is `frontend`, keep the Root Directory at the repository root and use the workspace build command below (`pnpm --filter web run build`) with output directory `frontend/.next`.

## 4. Build Settings

Existing scripts in `frontend/package.json` and `package.json`:

| Setting | Value | Source |
|---|---|---|
| Framework preset | Next.js | `frontend/package.json` (`next` `16.1.6`) |
| Install Command | `pnpm install --frozen-lockfile` | `.github/workflows/ci.yml` |
| Build Command (Root Directory `frontend`) | `pnpm run build` (executes `next build`) | `frontend/package.json` |
| Build Command (Root Directory = repository root) | `pnpm --filter web run build` (executes `next build`) | root `package.json`, `frontend/package.json` |
| Output Directory | `.next` when Root Directory is `frontend`; `frontend/.next` when Root Directory is the repository root | Next.js default; no `distDir` in `frontend/next.config.ts` |
| Node.js Version | 20 | `.github/workflows/ci.yml` |
| Package Manager | pnpm `10.18.2` | `package.json` `packageManager` |

These settings are **recommendations; no installCommand, buildCommand, or outputDirectory is declared in `vercel.json`**.

### Local Pre-Deployment Checks

Run from the repository root, matching CI and the [Build and Run Guide](./BUILD-AND-RUN.md):

```bash
pnpm install --frozen-lockfile
pnpm --filter web run lint
pnpm --filter web exec tsc --noEmit
pnpm --filter web run build
```

## 5. Environment Configuration

Set environment variables in the Vercel project's environment settings (Production, Preview, and Development), not in committed files. See [Environment Variables](./ENVIRONMENT_VARIABLES.md) for the full variable reference and [Frontend Security Best Practices](./FRONTEND-SECURITY.md) for how client and server variables are handled.

Key deployment facts from the code:

| Variable | Scope | Code that uses it |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Browser-exposed | `services/billingService.ts`, `services/auth.ts`, `services/apiKeyService.ts`, `services/kmsService.ts`, and other API services; defaults to `http://localhost:4000` |
| `NEXT_PUBLIC_STELLAR_NETWORK` | Browser-exposed | `config/network.ts`; defaults to `testnet` |
| `NEXT_PUBLIC_VITE_HORIZON_URL`, `NEXT_PUBLIC_VITE_NETWORK_PASSPHRASE`, `NEXT_PUBLIC_VITE_SOROBAN_CONTRACT_ID`, `NEXT_PUBLIC_VITE_SOROBAN_RPC_URL`, `NEXT_PUBLIC_VITE_GOVERNANCE_CONTRACT_ID`, `NEXT_PUBLIC_VITE_REGISTRY_CONTRACT_ID` | Browser-exposed | Stellar, Soroban, wallet, governance, and registry services |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Browser-exposed | `app/checkout/fiat/stripe-client.ts`; when unset, the checkout page shows a configuration notice instead of a payment form |
| `NEXT_PUBLIC_CHECKOUT_MERCHANT_ADDRESS` | Browser-exposed | `services/xlmPaymentService.ts`, `components/checkout/XLMCheckoutModal.tsx` |
| `STRIPE_SECRET_KEY` | Server-only | `lib/checkout/stripe-server.ts`, imported only by route handlers under `app/api/checkout/` |
| `SOROBAN_RPC_URL` | Server-only | `app/api/rpc/route.ts`; `/api/rpc` returns HTTP 503 when unset |

### Deployment-specific behavior in code

- **Fiat checkout fails closed in production**: `isCheckoutAuthConfigured()` in `frontend/lib/checkout/availability.ts` is hard-coded to `false`, and `isCheckoutAvailable()` returns false when `NODE_ENV === "production"`. Both `/api/checkout/payment-intent` and `/api/checkout/payment-intent/status` return HTTP 503 in production. Setting `STRIPE_SECRET_KEY` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is not sufficient to enable card checkout; see `frontend/.env.example` and `frontend/lib/checkout/availability.ts`.
- **Node.js runtime for checkout routes**: both checkout route handlers export `runtime = "nodejs"` because the Stripe Node SDK requires it.
- **In-memory checkout rate limiting**: `frontend/lib/checkout/rate-limit.ts` documents that its counters are per server instance and are not shared across serverless cold starts or instances; it is defence-in-depth, not a security boundary.
- **Frontend response headers**: `frontend/next.config.ts` defines no custom `headers()`, and root `vercel.json` defines no `headers`. Security headers such as `Content-Security-Policy` are currently set by the Express backend via `helmet()` (`backend/src/app.ts`), not by the Next.js frontend.

## 6. Related Documentation

- [Environment Variables](./ENVIRONMENT_VARIABLES.md)
- [Frontend Security Best Practices](./FRONTEND-SECURITY.md)
- [Build and Run Guide](./BUILD-AND-RUN.md)
- [Getting Started](./GETTING_STARTED.md)
