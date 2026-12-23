# Asset Views, Sorting and Pagination

This document explains how the StellarProof frontend displays
digital assets using table and grid layouts, handles sorting,
and manages paginated asset retrieval.

## 1. Overview

The frontend provides multiple asset presentation interfaces.

The main asset-related functionality includes:

- Table-based asset presentation.
- Grid-based asset presentation.
- Asset status presentation.
- Asset sorting.
- Pagination.
- Loading and empty states.
- Request cancellation.
- Wallet-dependent asset retrieval.

The implementation is distributed across dashboard pages,
reusable components, hooks, and service modules.

## 2. Main File Structure

Relevant files:

\`\`\`text
frontend/
├── app/
│   └── dashboard/
│       ├── assets/
│       │   ├── page.tsx
│       │   └── components/
│       │       ├── AssetTable.tsx
│       │       └── AssetGrid.tsx
│       │
│       └── overview/
│           └── page.tsx
│
├── components/
│   ├── dashboard/
│   │   ├── AssetsTable.tsx
│   │   ├── AssetsGrid.tsx
│   │   └── DashboardControls.tsx
│   │
│   └── ui/
│       └── Pagination.tsx
│
├── hooks/
│   └── useAssetPagination.ts
│
└── services/
    ├── assetService.ts
    ├── assetsMock.ts
    └── dashboardMetricsService.ts
\`\`\`

## 3. Asset Presentation Interfaces

The frontend contains separate asset presentation implementations
for the dashboard overview and the dedicated assets page.

These interfaces should not be treated as identical components.

### 3.1 Dashboard Overview

Route:

\`\`\`text
/dashboard/overview
\`\`\`

Implementation:

\`\`\`text
frontend/app/dashboard/overview/page.tsx
\`\`\`

The overview page supports two display modes:

- Table.
- Grid.

The selected mode is managed using React state:

\`\`\`tsx
const [view, setView] = useState<"table" | "grid">("table");
\`\`\`

The user can switch between views without navigating to
another route.

The page renders:

- VerifiedAssetsTable when table mode is selected.
- AssetsGrid when grid mode is selected.

Both components receive the dashboard asset collection.

### 3.2 Dedicated Assets Page

Route:

\`\`\`text
/dashboard/assets
\`\`\`

Implementation:

\`\`\`text
frontend/app/dashboard/assets/page.tsx
\`\`\`

This page provides a paginated asset table.

It uses:

- useWallet to obtain the connected wallet public key.
- useAssetPagination to manage page state and requests.
- fetchMockAssetPage as the current data adapter.
- AssetTable for rendering.
- Pagination for navigation.

The dedicated page currently renders a table rather than
the overview page's interactive table/grid switcher.

## 4. Table View

The dedicated asset table is:

\`\`\`text
frontend/app/dashboard/assets/components/AssetTable.tsx
\`\`\`

It displays the following information:

| Column | Description |
|---|---|
| Asset | Asset name |
| Type | Asset media or content type |
| Owner | Asset owner |
| Content Hash | Asset content hash |
| KMS Encryption | Encryption status |
| Verified At | Verification timestamp |
| Status | Verification status |
| Size | Asset size |

The component also supports:

- Loading skeleton.
- Empty state.
- Responsive horizontal scrolling.
- Status badges.
- KMS encryption indicators.

This particular table is a presentation component. It does
not currently implement sortable column controls.

### 4.1 Separate Sortable Dashboard Table

Another component exists at:

\`\`\`text
frontend/components/dashboard/AssetsTable.tsx
\`\`\`

This component implements sorting using React state and useMemo.

Supported sorting keys:

- verifiedAt
- status

Supported sort directions:

- asc
- desc

The initial sort configuration is:

\`\`\`tsx
const [sortKey, setSortKey] = useState<SortKey>("verifiedAt");
const [sortDir, setSortDir] = useState<SortDir>("desc");
\`\`\`

The component creates a copy of the supplied asset array before
sorting it.

This avoids mutating the original input array.

The status sort order is:

1. pending
2. verified
3. revoked

Date sorting uses parsed verification timestamps.

Missing verification timestamps are treated as zero.

Clicking an already-selected sort column reverses its direction.

Selecting a different column changes the active sort key.

## 5. Grid View

The overview grid implementation is:

\`\`\`text
frontend/components/dashboard/AssetsGrid.tsx
\`\`\`

The component displays assets in a responsive card layout.

It supports:

- Asset thumbnails.
- Thumbnail placeholders.
- Asset names.
- Creation dates.
- Verification status.
- Video indicators.
- Loading skeletons.
- Empty state.
- Error state.

The grid uses thumbnailUrl when available.

When an asset has no thumbnail URL, a placeholder is displayed.

Images are loaded lazily.

The grid does not independently fetch assets. It receives
the asset collection through its props.

## 6. Pagination Architecture

Pagination for the dedicated assets page is managed by:

\`\`\`text
frontend/hooks/useAssetPagination.ts
\`\`\`

The hook is designed to work with an asynchronous page-fetching
function.

### 6.1 PaginationRequest

The request interface contains:

| Field | Purpose |
|---|---|
| skip | Number of records to skip |
| limit | Maximum records requested |
| signal | AbortSignal for request cancellation |

### 6.2 PaginatedResult

The hook supports two response formats.

Total-based pagination:

\`\`\`tsx
{
  items: [],
  total: 100
}
\`\`\`

Continuation-based pagination:

\`\`\`tsx
{
  items: [],
  hasNext: true
}
\`\`\`

The total-based response allows the hook to calculate the
number of pages.

The continuation-based response uses hasNext to determine
whether another page is available.

### 6.3 Page Offset Calculation

The hook uses one-based page numbering.

The offset is calculated using:

\`\`\`text
skip = (page - 1) * pageSize
\`\`\`

For example, with a page size of 10:

| Page | Skip | Limit |
|---|---:|---:|
| 1 | 0 | 10 |
| 2 | 10 | 10 |
| 3 | 20 | 10 |
| 4 | 30 | 10 |

### 6.4 Page Size and Filter Changes

When the page size or filterKey changes, the hook resets
the active page to page 1.

The filterKey is intended to identify the current dataset
or filtering context.

The dedicated assets page uses the connected wallet public
key as its filter key.

This prevents pagination state from being reused across
different wallet contexts.

### 6.5 Request Cancellation

Each pagination request receives an AbortSignal.

The hook creates an AbortController and aborts the previous
request during effect cleanup.

This helps prevent outdated requests from updating the
current pagination state.

### 6.6 Invalid Pagination Responses

The hook validates returned page data.

Validation checks include:

- The response exists.
- items is an array.
- total is a non-negative safe integer when supplied.
- The total-based response does not also provide hasNext.
- The number of returned items does not exceed the remaining
  records when total is provided.
- hasNext is a boolean for continuation-based responses.

Invalid responses are converted into an error state.

### 6.7 Pagination State

The hook exposes:

| Property | Purpose |
|---|---|
| page | Current page |
| pageSize | Records per page |
| skip | Current offset |
| totalPages | Calculated total pages when available |
| hasNext | Whether another page is available |
| state | Loading, success, or error |
| onPage | Navigate to an adjacent page |
| retry | Retry a failed request |

Navigation is restricted to the previous page or the next
available page.

Retry increments the request attempt and triggers another fetch.

## 7. Asset Data Retrieval

The dedicated assets page currently uses:

\`\`\`text
frontend/services/assetsMock.ts
\`\`\`

The current page-fetching function is:

\`\`\`tsx
fetchMockAssetPage(request, publicKey)
\`\`\`

It returns a slice of mock asset records.

The adapter:

1. Receives skip and limit.
2. Receives the request AbortSignal.
3. Simulates request latency.
4. Returns the requested asset slice.
5. Includes the total record count.

This is a mock adapter, not a live backend pagination
endpoint or direct Soroban contract query.

The publicKey parameter is currently reserved and does not
filter the mock records.

The service is intentionally structured so that a future
production adapter can replace the mock implementation
while preserving the pagination hook contract.

## 8. Loading, Error and Empty States

The dedicated assets page handles:

| State | Behavior |
|---|---|
| Loading | Display table skeleton |
| Success | Display asset rows |
| Error | Display error and retry action |
| Empty | Display no-assets message |

The Pagination component receives the current page,
totalPages, hasNext, loading state, and navigation callback.

## 9. Development Guidelines

When extending asset presentation:

1. Keep asset retrieval in the service layer.
2. Keep pagination behavior in useAssetPagination.
3. Keep page-specific orchestration in the App Router page.
4. Keep reusable grid and table components separate.
5. Avoid mutating asset arrays during sorting.
6. Preserve AbortSignal support in asynchronous fetchers.
7. Reset pagination when the dataset or filters change.
8. Preserve the existing loading and error states.
9. Add tests for pagination boundaries and sorting behavior.

## 10. Important Implementation Notes

The repository contains more than one asset table implementation.

The dedicated /dashboard/assets page uses a non-sortable
AssetTable and a separate Pagination component.

The reusable frontend/components/dashboard/AssetsTable
component implements sorting by status and verifiedAt.

The overview page provides table/grid switching.

These behaviors belong to separate component flows and
should not be documented as though they are all controlled
by one shared component.

The current dedicated assets page uses mock asset data.
A future backend integration must preserve the pagination
request and response contracts or deliberately update
the associated hook and tests.

## 11. Related Files

- \`app/dashboard/assets/page.tsx\`
- \`app/dashboard/assets/components/AssetTable.tsx\`
- \`app/dashboard/assets/components/AssetGrid.tsx\`
- \`app/dashboard/overview/page.tsx\`
- \`components/dashboard/AssetsTable.tsx\`
- \`components/dashboard/AssetsGrid.tsx\`
- \`hooks/useAssetPagination.ts\`
- \`components/ui/Pagination.tsx\`
- \`services/assetsMock.ts\`
- \`services/assetService.ts\`
- \`services/dashboardMetricsService.ts\`
