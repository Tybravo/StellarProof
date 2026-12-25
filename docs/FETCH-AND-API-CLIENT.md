
# Frontend Fetch and API Client Layer

## Overview

The StellarProof frontend communicates with backend REST endpoints and external providers using the browser Fetch API and provider-specific SDKs.

This document describes the existing HTTP communication patterns, request configuration, headers, response handling, error normalization, and request cancellation.

## 1. Architecture

The frontend does not currently use one universal HTTP client for every integration.

Instead, individual services implement the request behavior required by their respective APIs.

Relevant files include:

```text
frontend/
├── app/
│   └── search/
│       └── services/
│           └── searchService.ts
└── services/
    ├── attestationsClient.ts
    ├── billingService.ts
    ├── ipfsService.ts
    ├── cloudinaryFallback.ts
    └── webhookService.ts
```

Different integrations may have different:

- Base URLs.
- Authentication requirements.
- Request headers.
- Request payload formats.
- Response structures.
- Error-handling requirements.

Do not assume that every service follows an identical request contract.

## 2. Fetch API

The native Fetch API is used to make HTTP requests.

Basic example:

```tsx
const response = await fetch("/api/attestations", {
  method: "GET",
  headers: {
    Accept: "application/json",
  },
});

if (!response.ok) {
  throw new Error("Unable to retrieve attestations.");
}

const data = await response.json();
```

The `response.ok` property indicates whether the HTTP response has a successful status code.

A fulfilled `fetch()` promise does not automatically mean that the HTTP operation succeeded. Check the response status before treating the response as successful.

## 3. Request Configuration

A fetch request may contain the following options:

| Option | Purpose |
|---|---|
| `method` | HTTP method such as GET, POST, PATCH, or DELETE |
| `headers` | Request metadata and content negotiation |
| `body` | Request payload |
| `signal` | Request cancellation |
| `credentials` | Controls credential handling where required |

Use only the options appropriate for the target endpoint.

### 3.1 GET requests

GET requests retrieve resources and commonly use query parameters.

Example from the certificate search implementation:

```tsx
const response = await fetch(url, {
  method: "GET",
  headers: {
    Accept: "application/json",
  },
  signal,
});
```

### 3.2 POST requests

POST requests commonly submit data or initiate operations.

Example:

```tsx
const response = await fetch(endpoint, {
  method: "POST",
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
  body: JSON.stringify(payload),
});
```

The content type must match the actual payload.

For `FormData`, do not manually set the multipart `Content-Type` header. The browser must generate the multipart boundary.

## 4. Base URL Configuration

The certificate search service uses:

```tsx
export const API_BASE_URL: string =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
```

The endpoint is constructed using:

```tsx
const CERTIFICATES_ENDPOINT =
  `${API_BASE_URL.replace(/\/$/, "")}/api/v1/certificates`;
```

The environment variable is documented in:

```text
frontend/.env.example
```

Example:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

Important considerations:

- Use the configured backend URL instead of hardcoding production URLs in application components.
- The localhost default is intended for local development.
- Next.js `NEXT_PUBLIC_` environment variables are exposed to browser bundles.
- Never place private API credentials or secret keys in public environment variables.

Not every integration uses this same base URL. Local Next.js API routes and third-party providers may use different endpoints.

## 5. Request Headers

Headers describe the request and may control authentication, content negotiation, or payload interpretation.

Common headers include:

| Header | Purpose |
|---|---|
| `Accept: application/json` | Requests a JSON response |
| `Content-Type: application/json` | Indicates a JSON request body |
| `Authorization` | Supplies authentication credentials where required |

Examples from existing implementations:

### Certificate search

```tsx
headers: {
  Accept: "application/json",
}
```

### Pinata uploads

```tsx
headers: {
  Authorization: `Bearer ${PINATA_JWT}`,
}
```

The Pinata service sends `FormData` without manually defining its multipart content type.

### Important security considerations

- Do not log authorization tokens.
- Do not expose server-only credentials through `NEXT_PUBLIC_` variables.
- Do not include private keys in frontend requests.
- Use the authentication mechanism expected by each endpoint.
- Avoid sending credentials to unrelated external origins.

## 6. Response Parsing

JSON responses should be parsed and validated according to the endpoint's expected contract.

Example:

```tsx
const response = await fetch(endpoint);

if (!response.ok) {
  throw new Error(`Request failed: ${response.status}`);
}

const payload = await response.json();
```

A response may contain:

- A successful data payload.
- An error message.
- A structured error object.
- An unexpected or non-JSON body.

Do not assume every response is valid JSON.

## 7. Error Normalization

The certificate search service provides an example of endpoint-specific error normalization.

File:

```text
frontend/app/search/services/searchService.ts
```

Its request handling distinguishes between:

1. Network failures.
2. Aborted requests.
3. Unsuccessful HTTP responses.
4. Invalid JSON responses.
5. Unsuccessful application-level responses.
6. Unexpected response structures.

For example:

```tsx
if (!response.ok) {
  throw new Error(
    body?.error ??
      body?.message ??
      `Certificate search failed with status ${response.status}.`
  );
}
```

For an unexpected response structure:

```tsx
if (!Array.isArray(raw)) {
  throw new Error(
    "Unexpected response shape from the certificates API."
  );
}
```

This prevents components from having to interpret the complete backend response format.

### Recommended error categories

| Error category | Example |
|---|---|
| Network | Unable to reach the backend |
| HTTP | Request returned an unsuccessful status |
| Application | Backend reports an unsuccessful operation |
| Parsing | Response is not valid JSON |
| Contract | Required response data is missing |
| Cancellation | Request was intentionally aborted |

Use clear, actionable error messages without leaking internal implementation details.

## 8. Request Cancellation

The frontend supports `AbortSignal` in relevant service operations.

Example:

```tsx
const controller = new AbortController();

try {
  const response = await fetch(endpoint, {
    signal: controller.signal,
  });

  if (!response.ok) {
    throw new Error("Request failed.");
  }

  const data = await response.json();
} finally {
  controller.abort();
}
```

In a React component, cancellation should generally happen during cleanup rather than immediately after a successful request.

Example:

```tsx
useEffect(() => {
  const controller = new AbortController();

  async function loadData() {
    try {
      await fetchAllCertificates({
        signal: controller.signal,
      });
    } catch (error) {
      if (
        error instanceof Error &&
        error.name === "AbortError"
      ) {
        return;
      }

      // Handle the actual request failure.
    }
  }

  void loadData();

  return () => controller.abort();
}, []);
```

Cancellation helps prevent stale requests from updating components after they are no longer needed.

## 9. Existing Service Examples

### 9.1 Certificate Search

File:

```text
frontend/app/search/services/searchService.ts
```

Responsibilities:

- Builds certificate API URLs.
- Applies search and pagination parameters.
- Sends GET requests.
- Parses the backend response envelope.
- Normalizes errors.
- Maps API certificate records into `SearchResult` objects.

Public functions:

```tsx
fetchAllCertificates(options?)
searchCertificates(query, options?)
```

### 9.2 Attestation Client

File:

```text
frontend/services/attestationsClient.ts
```

The client:

- Retrieves minted certificates.
- Uses pagination.
- Supports request cancellation.
- Checks unsuccessful HTTP responses.
- Extracts backend error messages when available.
- Returns the collected certificate records.

The service follows the cursor until the history is exhausted or its configured page limit is reached.

### 9.3 IPFS Service

File:

```text
frontend/services/ipfsService.ts
```

The service:

- Uploads media files to Pinata.
- Uploads manifest JSON.
- Applies bearer authorization.
- Uses size-aware upload timeouts.
- Handles abort and timeout errors.
- Returns a structured upload result.

Unlike the certificate search service, its upload functions return an `IpfsUploadResponse` rather than throwing for every upload failure.

Callers should respect that return contract.

## 10. API Response Contracts

Each service should use types that reflect its actual endpoint response.

Example:

```tsx
interface ApiEnvelope {
  success?: boolean;
  data?: {
    certificates?: ApiCertificate[];
    total?: number;
    limit?: number;
    skip?: number;
  };
  error?: string;
  message?: string;
}
```

The certificate search service uses an envelope like this to validate and transform certificate responses.

Guidelines:

- Keep API response types close to the service that owns the endpoint.
- Avoid using `any` for untrusted API responses.
- Validate required fields before mapping.
- Handle optional fields explicitly.
- Do not silently treat malformed responses as valid application data.

For stronger runtime guarantees, introduce validation only where it fits the existing endpoint contract and dependency conventions.

## 11. Security and Reliability

When adding or modifying HTTP requests:

- Keep secret credentials on the server.
- Use the appropriate authorization mechanism.
- Validate external response data.
- Handle network failures.
- Support cancellation where practical.
- Apply reasonable timeouts to long-running operations.
- Avoid logging sensitive request or response data.
- Preserve existing backend endpoint contracts.
- Avoid retrying non-idempotent operations without an explicit safe retry strategy.

## 12. Testing

The frontend has service-level tests under:

```text
frontend/services/__tests__/
```

Examples:

```text
attestationsClient.test.ts
billingService.test.ts
ipfsService.test.ts
rpcWrapper.test.ts
verificationService.test.ts
```

Search service tests are located alongside the feature's test files.

When changing HTTP behavior, test:

- Successful responses.
- Non-success HTTP statuses.
- Network failures.
- Invalid response bodies.
- Missing response properties.
- Request cancellation.
- Authentication and header configuration where relevant.

## Development Guidelines

Before introducing another API client:

1. Inspect the existing service responsible for the endpoint.
2. Check whether its current behavior can be reused.
3. Preserve the endpoint's response contract.
4. Add explicit TypeScript types.
5. Avoid duplicating error-handling logic unnecessarily.
6. Add tests for changed behavior.
7. Keep credentials and private configuration secure.

## Related Documentation

- [Service Layer and Data Flow](./SERVICE-LAYER-DATA-FLOW.md)
- [Frontend Environment Variables](./ENVIRONMENT_VARIABLES.md)
- [TypeScript Guidelines](./TYPESCRIPT.md)
- [Frontend Directory Structure](./DIRECTORY_STRUCTURE.md)
