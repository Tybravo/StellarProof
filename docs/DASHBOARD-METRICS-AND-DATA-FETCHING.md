# Dashboard Metrics and Data Fetching

This document explains how the StellarProof frontend retrieves,
normalizes, caches, and displays dashboard metrics.

It covers the dashboard metrics hook, service layer, API endpoint,
React Query integration, and UI rendering conventions.

## 1. Overview

The dashboard overview provides a summary of a user's digital
assets, verification activity, and recent platform activity.

The dashboard metrics implementation separates:

- Data retrieval.
- API response normalization.
- Query caching.
- Loading and error management.
- Metrics presentation.
- Asset presentation.

The primary implementation uses TanStack Query to manage
server-state retrieval.

## 2. Main File Structure

Relevant files:

\`\`\`text
frontend/
├── app/
│   └── dashboard/
│       └── overview/
│           └── page.tsx
│
├── components/
│   └── dashboard/
│       ├── MetricsOverview.tsx
│       ├── VerifiedAssetsTable.tsx
│       ├── AssetsGrid.tsx
│       └── dashboardFormat.ts
│
├── hooks/
│   └── api/
│       └── useDashboardMetrics.ts
│
├── services/
│   └── dashboardMetricsService.ts
│
└── context/
    └── QueryProvider.tsx
\`\`\`

## 3. Dashboard Metrics API

The data service is:

\`\`\`text
frontend/services/dashboardMetricsService.ts
\`\`\`

The configured API endpoint is:

\`\`\`http
GET /api/v1/users/me/dashboard/metrics
\`\`\`

The endpoint is constructed using:

\`\`\`tsx
process.env.NEXT_PUBLIC_API_URL
\`\`\`

When the environment variable is not configured, the current
service falls back to:

\`\`\`text
http://localhost:4000
\`\`\`

The endpoint is intended to return dashboard metrics for
the authenticated user.

### 3.1 Request Headers

The service sends:

\`\`\`http
Accept: application/json
\`\`\`

When a bearer token is supplied, it also sends:

\`\`\`http
Authorization: Bearer <token>
\`\`\`

The request accepts an optional AbortSignal.

### 3.2 Response Normalization

The service exposes:

\`\`\`tsx
normalizeDashboardMetrics(payload)
\`\`\`

The function converts an untrusted API payload into the
frontend DashboardMetrics interface.

It handles:

- Missing or malformed object properties.
- Invalid asset collections.
- Invalid activity collections.
- Missing identifiers.
- Missing asset names.
- Unknown statuses.
- Unknown media types.
- Missing numerical metrics.
- Alternative hash and identifier field names.

The normalization layer provides predictable values for
the React components.

### 3.3 DashboardMetrics Interface

The normalized response contains:

| Property | Description |
|---|---|
| totalAssets | Total asset count |
| totalVerifications | Total verification count |
| recentActivity | Recent activity records |
| assets | Dashboard asset records |

### 3.4 DashboardAsset Interface

Dashboard asset records contain:

- id
- name
- createdAt
- contentHash
- status
- privacy
- mediaType
- thumbnailUrl

Supported status values:

- verified
- pending
- revoked

Supported privacy values:

- public
- private

Supported media types:

- image
- video
- other

### 3.5 DashboardActivity Interface

Recent activity records contain:

- id
- description
- timestamp
- status

The normalized status values follow the dashboard asset
status contract.

## 4. Dashboard Metrics Hook

Implementation:

\`\`\`text
frontend/hooks/api/useDashboardMetrics.ts
\`\`\`

The hook uses TanStack Query.

Exported hook:

\`\`\`tsx
useDashboardMetrics(options)
\`\`\`

It delegates the actual HTTP request to:

\`\`\`tsx
fetchDashboardMetrics()
\`\`\`

### 4.1 Query Key

The base query key is:

\`\`\`tsx
["dashboard", "metrics"]
\`\`\`

The actual query key includes the authentication token
or an anonymous fallback value.

This allows separate query cache entries for different
authentication contexts.

### 4.2 Hook Options

| Option | Purpose |
|---|---|
| token | Optional bearer token |
| refetchIntervalMs | Optional polling interval |
| enabled | Enables or disables the query |
| retry | Retry policy |

The default retry policy is one retry.

Polling is disabled when refetchIntervalMs is omitted.

### 4.3 Loading and Error States

The hook returns a TanStack Query result.

The overview page uses:

- data
- isLoading
- error
- refetch

The hook does not swallow service errors.

Errors are surfaced through the query result so the UI
can display the appropriate message.

## 5. Dashboard Overview Rendering

Route:

\`\`\`text
/dashboard/overview
\`\`\`

Implementation:

\`\`\`text
frontend/app/dashboard/overview/page.tsx
\`\`\`

The overview page calls:

\`\`\`tsx
useDashboardMetrics()
\`\`\`

It uses the returned query state to determine what should
be displayed.

### 5.1 Metrics Overview

Implementation:

\`\`\`text
frontend/components/dashboard/MetricsOverview.tsx
\`\`\`

The component receives:

- totalAssets
- totalVerifications
- recentActivity

It is responsible for displaying the dashboard summary
and recent activity information.

### 5.2 Asset View Switching

The overview page manages a local view state.

Supported values:

- table
- grid

The default view is table.

The selected view determines whether the page renders:

- VerifiedAssetsTable
- AssetsGrid

Changing the selected view does not trigger a new metrics
request.

Both views receive the assets already returned by the
dashboard metrics query.

## 6. Data Fetching Lifecycle

The complete dashboard metrics flow is:

\`\`\`text
Dashboard Overview
        |
        v
useDashboardMetrics()
        |
        v
TanStack Query
        |
        v
fetchDashboardMetrics()
        |
        v
GET /api/v1/users/me/dashboard/metrics
        |
        v
API Response
        |
        v
normalizeDashboardMetrics()
        |
        v
DashboardMetrics
        |
        v
React Query Cache
        |
        v
Dashboard Overview
        |
        +-------------------+
        |                   |
        v                   v
 MetricsOverview       Asset Views
                            |
                     +------+------+
                     |             |
                     v             v
                   Table          Grid
\`\`\`

## 7. Error Handling

The service attempts to parse the response as JSON.

When the HTTP response is unsuccessful, it extracts a
user-readable message from the response where available.

The service throws an Error rather than silently returning
an empty dashboard.

This allows TanStack Query to expose the error to the page.

The overview page displays an alert and a Retry button.

The Retry button calls the query's refetch function.

## 8. Loading State

While the dashboard metrics query is loading, the overview
page displays animated skeleton elements.

The loading container uses aria-busy to communicate its
loading state.

The asset table and grid also receive loading information
so that their presentation remains consistent.

## 9. Query Caching and Refetching

TanStack Query manages:

- Query caching.
- Request lifecycle.
- Loading state.
- Error state.
- Retry behavior.
- Optional polling.

The hook provides a stable query key for dashboard metrics.

The optional refetchIntervalMs setting allows callers to
enable periodic metric refreshes when appropriate.

The default behavior does not continuously poll the endpoint.

## 10. API Configuration

The service uses:

\`\`\`text
NEXT_PUBLIC_API_URL
\`\`\`

This variable should point to the backend API base URL.

The endpoint is constructed by removing a trailing slash
from the base URL before appending the dashboard metrics path.

This avoids duplicate slashes in the resulting endpoint.

Do not hardcode deployment-specific API URLs in the
dashboard page or reusable components.

## 11. Development Guidelines

When extending dashboard metrics functionality:

1. Keep HTTP requests in dashboardMetricsService.ts.
2. Keep query management in useDashboardMetrics.ts.
3. Keep response normalization in the service layer.
4. Keep presentation in dashboard components.
5. Preserve the DashboardMetrics TypeScript interface.
6. Pass AbortSignal through the service request.
7. Do not silently convert failed requests into empty metrics.
8. Keep loading and error states explicit.
9. Reuse the existing QueryProvider.
10. Add tests for normalization and query behavior when
    changing the data contract.

## 12. Important Implementation Notes

The metrics service uses the backend endpoint
/api/v1/users/me/dashboard/metrics.

This should not be confused with the separate frontend
Next.js route handlers under frontend/app/api/.

The dashboard overview page retrieves metrics through
the service and hook rather than directly calling fetch.

The asset view switch is client-side presentation state.
It does not independently retrieve another copy of the
dashboard metrics.

The backend response contract should remain consistent
with the frontend normalization layer.

## 13. Related Files

- \`app/dashboard/overview/page.tsx\`
- \`components/dashboard/MetricsOverview.tsx\`
- \`components/dashboard/VerifiedAssetsTable.tsx\`
- \`components/dashboard/AssetsGrid.tsx\`
- \`hooks/api/useDashboardMetrics.ts\`
- \`services/dashboardMetricsService.ts\`
- \`context/QueryProvider.tsx\`
