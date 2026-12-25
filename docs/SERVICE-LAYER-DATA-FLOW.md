
# Frontend Service Layer and Data Flow

## Overview

The StellarProof frontend uses service modules to separate application interface components from communication with backend APIs, external storage providers, wallet integrations, and Stellar blockchain infrastructure.

The service layer keeps network requests and reusable integration logic outside page components wherever practical.

This document explains how frontend components, hooks, services, API endpoints, and external SDKs interact.

## 1. Architecture Overview

The typical data flow is:

```text
User Interaction
       |
       v
Page / Feature Component
       |
       v
Custom Hook (when applicable)
       |
       v
Service Module
       |
       +----------------------+
       |                      |
       v                      v
Backend REST API        External SDK / Provider
       |                      |
       v                      v
Backend Services        Stellar / IPFS / Wallet
       |                      |
       +----------+-----------+
                  |
                  v
         Service Response
                  |
                  v
       Component State / Query
                  |
                  v
          Rendered Interface
```

Not every operation follows every layer. Simple components may call a service directly, while more complex features may use hooks or application state management.

## 2. Main Service Directories

### 2.1 Application-wide services

Location:

```text
frontend/services/
```

This directory contains reusable integration and business-operation modules.

Examples:

| Service | Responsibility |
|---|---|
| `assetService.ts` | Asset-related operations |
| `auth.ts` | Authentication operations |
| `billingService.ts` | Billing and subscription operations |
| `certificate.ts` | Certificate-related operations |
| `creatorService.ts` | Creator-related operations |
| `cryptoService.ts` | Cryptographic operations |
| `governanceService.ts` | Governance operations |
| `horizonService.ts` | Stellar Horizon interactions |
| `ipfsService.ts` | IPFS and Pinata uploads |
| `kmsService.ts` | Key management integration |
| `oracleService.ts` | Oracle-related operations |
| `rpcWrapper.ts` | Stellar and Soroban RPC failover |
| `sorobanClient.ts` | Soroban client integration |
| `transactionService.ts` | Transaction operations |
| `verificationService.ts` | Verification and submission operations |
| `wallet.ts` | Wallet integration |
| `web2DashboardService.ts` | Dashboard data operations |

Services should own integration-specific logic and expose functions that application components can consume.

### 2.2 Feature-specific services

Some services live alongside the features that use them.

Examples:

```text
frontend/
├── app/
│   ├── search/
│   │   └── services/
│   │       └── searchService.ts
│   └── creators/
│       └── services/
│           └── creatorService.ts
└── services/
```

Feature-specific services are appropriate when their responsibilities and data contracts are closely associated with a particular feature.

For example:

- `app/search/services/searchService.ts` retrieves and transforms certificate search data.
- `app/creators/services/creatorService.ts` derives creator directory information from certificate records.

Do not move feature-specific services into the global services directory without considering their existing imports and responsibilities.

## 3. How Components Connect to Services

A page or feature component is responsible for presenting information and responding to user interactions.

A service is responsible for performing the corresponding data operation.

A simplified example:

```tsx
"use client";

import { useEffect, useState } from "react";
import {
  fetchAllCertificates,
} from "@/app/search/services/searchService";
import type { SearchResult } from "@/app/search/types";

export function CertificateList() {
  const [certificates, setCertificates] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCertificates() {
      try {
        setLoading(true);
        setError(null);

        const results = await fetchAllCertificates({
          signal: controller.signal,
        });

        setCertificates(results);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load certificates."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadCertificates();

    return () => controller.abort();
  }, []);

  if (loading) {
    return <p>Loading certificates...</p>;
  }

  if (error) {
    return <p role="alert">{error}</p>;
  }

  return (
    <ul>
      {certificates.map((certificate) => (
        <li key={certificate.id}>
          {certificate.name ?? certificate.id}
        </li>
      ))}
    </ul>
  );
}
```

This example illustrates the service-consumption pattern. Existing feature implementations should continue to use their established loading, error, and state-management conventions.

## 4. Service Responsibilities

A well-organized service should:

1. Expose clearly named functions for supported operations.
2. Define or import appropriate TypeScript interfaces.
3. Handle communication with its intended API or SDK.
4. Transform external responses into application-friendly data where appropriate.
5. Propagate meaningful errors to calling components.
6. Support request cancellation where the underlying operation allows it.
7. Avoid depending directly on page-specific presentation logic.

Services should not render React components or directly manipulate the DOM.

## 5. Example: Certificate Search Data Flow

Implementation:

```text
frontend/app/search/
├── services/
│   └── searchService.ts
├── components/
│   ├── GridView.tsx
│   └── ListView.tsx
└── types/
```

The search service:

- Builds the certificate API URL.
- Applies search and pagination parameters.
- Sends an HTTP GET request.
- Parses the backend response.
- Handles unsuccessful responses.
- Converts certificate records into `SearchResult` objects.

The public service functions include:

```tsx
fetchAllCertificates(options?)
searchCertificates(query, options?)
```

The returned data is designed for consumption by the search feature rather than requiring presentation components to understand the complete backend response structure.

## 6. Example: Creator Directory Data Flow

Implementation:

```text
frontend/app/creators/
├── services/
│   └── creatorService.ts
└── components/
```

The creator service reuses the certificate search service.

Its responsibilities include:

- Requesting certificate records.
- Grouping certificates by creator address.
- Aggregating asset counts.
- Tracking the latest mint activity.
- Merging creators across paginated results.

The public function is:

```tsx
fetchCreators(options?)
```

This allows the creator directory to reuse existing certificate data rather than duplicating the underlying API implementation.

## 7. Example: IPFS and Storage Data Flow

Implementation:

```text
frontend/services/ipfsService.ts
```

The IPFS service handles uploads to Pinata.

Its public operations include:

```tsx
uploadFileToIPFS(file)
uploadManifestToIPFS(manifest, filename?)
```

The service:

1. Accepts a file or manifest.
2. Constructs the appropriate `FormData` payload.
3. Sends the upload request.
4. Handles timeouts and unsuccessful responses.
5. Returns a structured upload result containing the CID when successful.

The upload service returns an `IpfsUploadResponse`, allowing the calling feature to decide how to present the result.

## 8. Example: Stellar and Soroban Integration

Relevant modules include:

```text
frontend/services/
├── horizonService.ts
├── rpcWrapper.ts
├── sorobanClient.ts
├── sorobanRpc.ts
├── transactionService.ts
├── verificationService.ts
└── wallet.ts
```

These modules provide integration with Stellar network infrastructure, Soroban RPC, wallet operations, and transaction-related functionality.

Typical responsibilities include:

- Resolving network configuration.
- Communicating with Stellar endpoints.
- Preparing transaction operations.
- Interacting with connected wallets.
- Signing or submitting transactions through supported integrations.
- Handling RPC failures and network errors.

Blockchain operations should remain within the appropriate service or SDK integration rather than being duplicated inside presentation components.

## 9. Services and React Hooks

Hooks can coordinate asynchronous operations and expose data to components.

The frontend includes API-related hooks under:

```text
frontend/hooks/api/
```

For example:

```text
frontend/hooks/api/useDashboardMetrics.ts
```

A hook can encapsulate:

- Loading state.
- Error state.
- Request lifecycle.
- Data synchronization.
- Integration with React Query or other state-management mechanisms.

Use a hook when multiple components or a complex component lifecycle benefit from shared request-state management.

A service and a hook have different responsibilities:

| Service | Hook |
|---|---|
| Performs data operations | Coordinates React lifecycle |
| Communicates with APIs or SDKs | Exposes state to components |
| Transforms external data | Manages loading and error state |
| Can be consumed outside React | Must follow React hook rules |

## 10. Error Handling

Errors should be handled at the layer that has sufficient context.

Recommended responsibilities:

- Services: detect unsuccessful requests and normalize operation-specific errors.
- Hooks: expose request failures through their state or query result.
- Components: display understandable messages and recovery actions.

Avoid silently swallowing errors.

Do not expose secret credentials, private keys, authorization headers, or sensitive backend response details in user-facing messages.

## 11. Request Cancellation

Where supported, use `AbortSignal` to prevent obsolete requests from continuing.

Example:

```tsx
const controller = new AbortController();

const results = await fetchAllCertificates({
  signal: controller.signal,
});

// When the request is no longer needed:
controller.abort();
```

Services should propagate cancellation appropriately instead of converting every aborted request into a generic network error.

## 12. Development Guidelines

When adding a new frontend service:

1. Check whether an existing service already handles the operation.
2. Decide whether the functionality belongs in `frontend/services/` or a feature-specific `services/` directory.
3. Define explicit TypeScript types.
4. Keep external communication out of presentation components.
5. Preserve existing API and SDK contracts.
6. Add or update service tests.
7. Document public operations and important error behavior.

## Related Documentation

- [Frontend Directory Structure](./DIRECTORY_STRUCTURE.md)
- [TypeScript Guidelines](./TYPESCRIPT.md)
- [Frontend API Client Layer](./FETCH-AND-API-CLIENT.md)
- [Shared UI Components](./SHARED-UI-COMPONENTS.md)
