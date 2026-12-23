# Developer Dashboard Overview

This document describes the StellarProof frontend dashboard, including its layout, navigation structure, major sections, and user interactions.

The dashboard allows users to manage verified content, digital assets, certificates, billing information, API keys, and webhook integrations.

## 1. Overview

The dashboard is implemented using the Next.js App Router.

Its main implementation files are:

```text
frontend/app/dashboard/
frontend/components/dashboard/
frontend/components/layout/DashboardSidebar.tsx
```

The dashboard uses a nested layout to provide shared navigation and page structure across dashboard routes.

## 2. Dashboard Architecture

The dashboard follows this layout hierarchy:

```text
RootLayout
└── DashboardLayout
    └── AuthGuard
        └── Dashboard Container
            ├── DashboardSidebar
            │   ├── Overview
            │   ├── Assets
            │   ├── Certificates
            │   ├── Billing
            │   ├── API Keys
            │   ├── Settings
            │   ├── Webhook Logs
            │   └── Sign Out
            │
            └── Main Content
                └── Current Dashboard Page
```

The nested dashboard layout is maintained in:

```text
frontend/app/dashboard/layout.tsx
```

It provides:

- Authentication guard integration.
- Shared sidebar navigation.
- Main dashboard content container.
- Responsive page layout.

The `AuthGuard` wraps the dashboard interface.

## 3. Dashboard Layout

### 3.1 Dashboard Layout Component

File:

```text
frontend/app/dashboard/layout.tsx
```

The layout renders the sidebar and the current route content.

The main content area uses responsive padding to accommodate different screen sizes.

### 3.2 Desktop Navigation

On larger screens, the sidebar appears as a persistent vertical navigation panel.

The sidebar uses a fixed-width desktop layout.

### 3.3 Mobile Navigation

On smaller screens, the sidebar is replaced by a collapsible navigation drawer.

The mobile navigation includes:

- A menu toggle.
- An animated drawer.
- An overlay.
- Navigation links.
- Automatic drawer closure after navigation.

The sidebar implementation uses Framer Motion for its mobile drawer animations.

## 4. Dashboard Navigation

The sidebar is implemented in:

```text
frontend/components/layout/DashboardSidebar.tsx
```

The navigation links are defined through the existing `LINKS` configuration.

### Navigation Map

| Section | Route | Purpose |
|---|---|---|
| Overview | `/dashboard` | Main dashboard |
| Assets | `/dashboard/assets` | Digital asset management |
| Certificates | `/dashboard/certificates` | Minted certificate management |
| Billing | `/dashboard/billing` | Subscription and billing management |
| API Keys | `/dashboard/developer/keys` | Developer API key management |
| Settings | `/dashboard/settings` | Dashboard settings entry |
| Webhook Logs | `/dashboard/developer/webhooks/deliveries` | Webhook delivery history |

The sidebar also provides a sign-out action.

### Active Navigation

The sidebar uses Next.js `usePathname()` to determine the active route.

The active link receives a highlighted visual style.

For nested routes, the sidebar recognizes matching parent paths.

The `/dashboard` overview link is treated as an exact route match.

### Sign Out

The sign-out action opens a confirmation modal.

Users can either:

- Cancel the operation.
- Confirm sign-out.

The confirmation flow uses the existing modal context and authentication logout functionality.

## 5. Dashboard Overview

Main page:

```text
frontend/app/dashboard/page.tsx
```

The dashboard page renders:

```text
frontend/components/dashboard/Web2DashboardView.tsx
```

The main dashboard provides an overview of the user's digital products and verification records.

### 5.1 Welcome Section

The welcome section displays:

- User name when available.
- User email.
- Authentication context.
- Dashboard introduction.
- Billing navigation.
- A shortcut to verify new content.

The verification shortcut navigates to:

```text
/verify
```

### 5.2 Quick Actions

The dashboard includes quick-action controls for accessing important dashboard functionality.

These controls are connected to the dashboard's active navigation state.

### 5.3 Dashboard Tabs

The main dashboard provides four content tabs.

| Tab | Description |
|---|---|
| My Products | Displays the user's digital products |
| Verification Requests | Displays verification request records |
| Manifests & Attestations | Displays manifest and attestation information |
| Certificates | Displays certificate records |

The dashboard also provides a search field for filtering records.

Changing the active tab resets the current pagination position.

### 5.4 Data Loading and Error Handling

The dashboard manages its data-loading state and displays loading placeholders while records are retrieved.

When an error occurs, the interface displays an error message and provides a retry action.

When no records are available, the relevant section displays an empty state.

## 6. Assets Management

Route:

```text
/dashboard/assets
```

Page:

```text
frontend/app/dashboard/assets/page.tsx
```

This section provides an overview of digital assets.

Its functionality includes:

- Asset listing.
- Asset table presentation.
- Pagination.
- Loading indicators.
- Error handling.
- Retry functionality.

The page uses the existing asset pagination hook and asset components.

Relevant files:

```text
frontend/hooks/useAssetPagination.ts
frontend/components/ui/Pagination.tsx
frontend/app/dashboard/assets/components/AssetTable.tsx
frontend/app/dashboard/assets/components/AssetGrid.tsx
```

The assets page uses the connected wallet context when requesting asset data.

## 7. Certificates Management

Route:

```text
/dashboard/certificates
```

Page:

```text
frontend/app/dashboard/certificates/page.tsx
```

The certificates section displays minted provenance certificates.

Certificate cards provide information including:

- Certificate ID.
- Minting date.
- Content hash.
- Attestation hash.

Selecting a certificate opens its corresponding certificate details route:

```text
/certificate/[id]
```

The page also handles:

- Wallet connection requirements.
- Loading states.
- Empty certificate results.
- Request errors.
- Retry operations.

The certificate data is retrieved through the existing attestations client service.

## 8. Billing Management

Route:

```text
/dashboard/billing
```

Page:

```text
frontend/app/dashboard/billing/page.tsx
```

The billing section provides subscription and billing history information.

Its main functionality includes:

- Subscription plan information.
- Subscription status.
- Billing period information.
- Verification usage.
- Next payment information.
- Billing history.
- Invoice information.
- Subscription management actions.

The billing page uses existing billing services and reusable billing components.

Related files:

```text
frontend/components/billing/PlanManager.tsx
frontend/services/billingService.ts
frontend/services/billingMock.ts
frontend/app/dashboard/billing/invoices.tsx
```

The interface supports loading and error states and provides a structured view of billing information.

## 9. Developer Tools

Developer functionality is organized under:

```text
frontend/app/dashboard/developer/
```

### 9.1 API Keys

Route:

```text
/dashboard/developer/keys
```

Page:

```text
frontend/app/dashboard/developer/keys/page.tsx
```

The API Keys section provides developer credential management.

Its implementation includes the developer key interface and supporting key-management interactions.

Related component:

```text
frontend/components/developer/RevealKeyModal.tsx
```

### 9.2 Webhooks

Route:

```text
/dashboard/developer/webhooks
```

Page:

```text
frontend/app/dashboard/developer/webhooks/page.tsx
```

The webhook management section allows developers to configure endpoints for receiving verification-related events.

Its functionality includes:

- Registering webhook endpoints.
- Selecting supported event types.
- Listing configured webhooks.
- Displaying validation errors.
- Handling submission errors.
- Displaying success notifications.
- Revealing newly generated webhook secrets.

The page uses the existing webhook service and global toast notification context.

Related files:

```text
frontend/services/webhookService.ts
frontend/components/developer/RevealKeyModal.tsx
frontend/context/ToastContext.tsx
```

### 9.3 Webhook Delivery Logs

Route:

```text
/dashboard/developer/webhooks/deliveries
```

Page:

```text
frontend/app/dashboard/developer/webhooks/deliveries/page.tsx
```

This section provides access to webhook delivery records.

It is available through the Webhook Logs navigation item.

### 9.4 Developer Documentation

Route:

```text
/dashboard/developer/docs
```

Page:

```text
frontend/app/dashboard/developer/docs/page.tsx
```

This page provides the existing developer documentation interface.

It is a separate dashboard route and is not currently included in the sidebar's `LINKS` configuration.

## 10. Dashboard Overview Route Distinction

The repository also contains:

```text
frontend/app/dashboard/overview/page.tsx
```

This is a separate route:

```text
/dashboard/overview
```

It should not be confused with the main `/dashboard` page.

The separate overview page uses:

```text
frontend/hooks/api/useDashboardMetrics.ts
```

It displays:

- Dashboard metrics.
- Recent activity.
- Verified assets.
- Table and grid asset views.
- Loading and error states.

The sidebar's Overview item currently points to `/dashboard`, not `/dashboard/overview`.

## 11. Dashboard Settings

The sidebar contains a Settings navigation entry:

```text
/dashboard/settings
```

The repository also contains the subscription settings page:

```text
frontend/app/dashboard/settings/subscription/page.tsx
```

The subscription settings route is:

```text
/dashboard/settings/subscription
```

Settings functionality should be extended through the existing dashboard route structure.

## 12. Responsive Design

The dashboard uses responsive Tailwind CSS classes.

Its navigation behavior changes according to viewport size.

### Desktop

- Persistent sidebar.
- Main content displayed beside navigation.
- Sidebar navigation remains visible.

### Mobile

- Collapsible sidebar.
- Menu toggle button.
- Slide-out navigation drawer.
- Overlay behind the drawer.
- Navigation closes after selecting a destination.

The implementation also includes accessible navigation labels and focus-visible styles.

## 13. State Management and Integration

The dashboard reuses existing application contexts, hooks, services, and components.

Important integrations include:

| Integration | Responsibility |
|---|---|
| AuthContext | User authentication and logout |
| WalletContext | Wallet connection and public key |
| ToastContext | Global notification feedback |
| ModalProvider | Shared modal interactions |
| Dashboard hooks | Dashboard data and metrics |
| Dashboard services | Data retrieval and application operations |

These integrations allow dashboard pages to share existing functionality rather than implementing independent state-management systems.

## 14. Adding a New Dashboard Section

New dashboard sections should follow the existing Next.js App Router structure.

For example:

```text
frontend/app/dashboard/activity/
└── page.tsx
```

This creates the route:

```text
/dashboard/activity
```

To include it in the sidebar, update:

```text
frontend/components/layout/DashboardSidebar.tsx
```

Add the navigation entry to the existing `LINKS` array, following the current `SidebarLink` interface.

Use existing shared components, services, contexts, and hooks where appropriate.

Do not introduce another dashboard layout when the existing nested layout can support the new section.

## 15. Development Guidelines

When working on the dashboard:

1. Follow the existing App Router conventions.
2. Reuse `DashboardSidebar` and the existing dashboard layout.
3. Keep reusable dashboard components under `frontend/components/dashboard/`.
4. Keep developer-specific functionality within the developer section.
5. Use existing authentication and wallet contexts.
6. Reuse existing API and service integrations.
7. Maintain responsive navigation behavior.
8. Preserve loading, empty, and error states.
9. Maintain accessibility attributes.
10. Add or update tests when changing dashboard behavior.

## 16. Related Source Files

| File | Responsibility |
|---|---|
| `frontend/app/dashboard/layout.tsx` | Shared dashboard layout |
| `frontend/app/dashboard/page.tsx` | Main dashboard page |
| `frontend/components/dashboard/Web2DashboardView.tsx` | Main dashboard interface |
| `frontend/components/layout/DashboardSidebar.tsx` | Sidebar navigation |
| `frontend/app/dashboard/assets/page.tsx` | Asset management |
| `frontend/app/dashboard/certificates/page.tsx` | Certificate management |
| `frontend/app/dashboard/billing/page.tsx` | Billing |
| `frontend/app/dashboard/developer/keys/page.tsx` | API key management |
| `frontend/app/dashboard/developer/webhooks/page.tsx` | Webhook management |
| `frontend/app/dashboard/developer/webhooks/deliveries/page.tsx` | Webhook delivery logs |
| `frontend/app/dashboard/developer/docs/page.tsx` | Developer documentation |
| `frontend/app/dashboard/overview/page.tsx` | Separate metrics overview |

## 17. Testing and Validation

Relevant dashboard tests are maintained alongside their components and pages.

Examples include:

```text
frontend/components/layout/__tests__/DashboardSidebar.test.tsx
frontend/components/dashboard/__tests__/Web2DashboardView.test.tsx
frontend/app/dashboard/overview/page.test.tsx
frontend/app/dashboard/assets/page.test.tsx
```

Run the frontend checks:

```bash
pnpm --filter web run lint
```

```bash
pnpm --filter web exec tsc --noEmit
```

```bash
pnpm --filter web run test
```

```bash
pnpm --filter web run build
```

## 18. Related Documentation

- [Frontend Directory Structure](./DIRECTORY_STRUCTURE.md)
- [Next.js App Router Structure](./APP_ROUTER.md)
- [Shared UI Components](./SHARED-UI-COMPONENTS.md)
- [Getting Started](./GETTING_STARTED.md)
