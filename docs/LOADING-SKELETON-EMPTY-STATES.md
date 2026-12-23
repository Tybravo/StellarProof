
# Frontend Loading, Skeleton and Empty States

## Overview

The StellarProof frontend uses loading indicators, skeleton placeholders, and empty-state components to communicate the status of asynchronous operations and data-driven interfaces.

These patterns help users understand whether information is loading, unavailable, or simply has not been created yet.

This document describes the existing component inventory, usage patterns, design standards, and accessibility considerations.

## 1. State Definitions

The frontend should distinguish between different content states.

| State | Meaning | Expected presentation |
|---|---|---|
| Loading | Data is being retrieved or processed | Loading indicator or skeleton |
| Success | Data was retrieved successfully | Actual content |
| Empty | Request succeeded but returned no records | Empty-state component |
| Error | Request failed | Error message and recovery action |
| Partial | Some information is available | Available content with appropriate feedback |

An empty response must not automatically be treated as a failed request.

Similarly, a failed API request must not be displayed as an empty collection.

## 2. Component Inventory

### 2.1 Shared Skeleton Components

File:

```text
frontend/components/ui/Skeleton.tsx
```

The file exports the following components:

| Component | Purpose |
|---|---|
| `Skeleton` | Base animated placeholder |
| `TextSkeleton` | Placeholder for text content |
| `CardSkeleton` | Placeholder for card layouts |
| `TableSkeleton` | Placeholder for table layouts |
| `WizardSkeleton` | Placeholder for multi-step forms |
| `DashboardAssetGridSkeleton` | Dashboard asset-grid loading state |
| `DashboardHistorySkeleton` | Dashboard history/table loading state |

These components provide reusable loading placeholders that can be used by different features.

### 2.2 Empty-State Components

Location:

```text
frontend/components/ui/EmptyStates/
```

Existing components:

| Component | Purpose |
|---|---|
| `EmptyState.tsx` | General-purpose empty-state presentation |
| `EmptyVault.tsx` | Empty vault presentation |
| `SearchNoResults.tsx` | Search empty-state export |
| `index.ts` | Shared exports |

### 2.3 Search Empty State

File:

```text
frontend/components/search/NoResultsState.tsx
```

This component provides search-specific empty-state presentation.

It supports:

- Optional search query display.
- Optional custom styling.
- An optional clear-filters action.

The `SearchNoResults.tsx` file in the EmptyStates directory re-exports this component.

## 3. Base Skeleton Component

Import:

```tsx
import { Skeleton } from "@/components/ui/Skeleton";
```

The component accepts standard React HTML div attributes.

Example:

```tsx
<Skeleton className="h-6 w-40" />
```

The base component provides:

- Pulse animation.
- Rounded corners.
- Neutral background styling.
- Light and dark theme support.
- Customizable CSS classes.

Use the base component when an existing specialized skeleton does not match the required layout.

## 4. TextSkeleton

Import:

```tsx
import { TextSkeleton } from "@/components/ui/Skeleton";
```

Props:

| Prop | Type | Default |
|---|---|---|
| `lines` | `number` | `1` |
| `className` | `string` | — |

Example:

```tsx
<TextSkeleton lines={3} />
```

The component renders the requested number of text placeholders.

The final line is shortened when multiple lines are requested to provide a more natural text-loading appearance.

## 5. CardSkeleton

Import:

```tsx
import { CardSkeleton } from "@/components/ui/Skeleton";
```

Example:

```tsx
<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
  {Array.from({ length: 3 }).map((_, index) => (
    <CardSkeleton key={index} />
  ))}
</div>
```

The card skeleton provides placeholders for:

- An icon or image.
- A heading.
- Supporting text.
- An action area.

Use it when the final content is organized into card-based layouts.

## 6. TableSkeleton

Import:

```tsx
import { TableSkeleton } from "@/components/ui/Skeleton";
```

Props:

| Prop | Type | Default |
|---|---|---|
| `rows` | `number` | `5` |
| `className` | `string` | — |

Example:

```tsx
<TableSkeleton rows={5} />
```

The component renders a four-column table placeholder with configurable rows.

Use it for data-heavy interfaces where displaying a blank table during loading would create a confusing experience.

## 7. WizardSkeleton

Import:

```tsx
import { WizardSkeleton } from "@/components/ui/Skeleton";
```

Example:

```tsx
<WizardSkeleton />
```

This component provides placeholders for:

- A wizard heading.
- A primary content or upload section.
- Form labels.
- Form inputs.
- Navigation actions.

Use it when loading multi-step forms or interfaces that follow a wizard layout.

## 8. Dashboard Skeleton Components

### DashboardAssetGridSkeleton

Import:

```tsx
import {
  DashboardAssetGridSkeleton,
} from "@/components/ui/Skeleton";
```

Props:

| Prop | Type | Default |
|---|---|---|
| `count` | `number` | `6` |
| `className` | `string` | — |

Example:

```tsx
<DashboardAssetGridSkeleton count={6} />
```

The component represents dashboard asset cards with media thumbnails, labels, and supporting text.

### DashboardHistorySkeleton

Import:

```tsx
import {
  DashboardHistorySkeleton,
} from "@/components/ui/Skeleton";
```

Props:

| Prop | Type | Default |
|---|---|---|
| `rows` | `number` | `5` |
| `className` | `string` | — |

Example:

```tsx
<DashboardHistorySkeleton rows={5} />
```

This component represents dashboard history records with a header and placeholder rows.

## 9. General EmptyState Component

File:

```text
frontend/components/ui/EmptyStates/EmptyState.tsx
```

Import:

```tsx
import EmptyState, {
  noResultsActions,
  uploadFirstAssetAction,
} from "@/components/ui/EmptyStates";
```

Props:

| Prop | Type | Default | Description |
|---|---|---|---|
| `title` | `string` | Required | Empty-state heading |
| `description` | `string` | Required | Explanation |
| `icon` | `React.ReactNode` | Upload icon | Optional icon |
| `actions` | `EmptyStateAction[]` | `[]` | Available actions |

Example:

```tsx
import EmptyState from "@/components/ui/EmptyStates";

export function EmptyCertificates() {
  return (
    <EmptyState
      title="No certificates yet"
      description="Your verified certificates will appear here."
      actions={[
        {
          label: "Start verification",
          href: "/launch",
          variant: "primary",
        },
      ]}
    />
  );
}
```

### EmptyStateAction

The action interface supports:

```tsx
export interface EmptyStateAction {
  label: string;
  onClick?: () => void;
  href?: string;
  variant?: "primary" | "secondary";
  icon?: React.ReactNode;
}
```

An action with an `href` renders a Next.js link.

An action without an `href` renders a button that invokes its callback.

### Helper Functions

The component exports two helper functions.

**`noResultsActions(onClearFilters)`**

Creates a secondary action for clearing filters.

Example:

```tsx
const actions = noResultsActions(() => {
  // Clear the current filters.
});
```

**`uploadFirstAssetAction(href?)`**

Creates an action linking to the upload flow.

The default destination is:

```text
/launch
```

Example:

```tsx
const action = uploadFirstAssetAction("/launch");
```

## 10. EmptyVault Component

File:

```text
frontend/components/ui/EmptyStates/EmptyVault.tsx
```

Import:

```tsx
import EmptyVault from "@/components/ui/EmptyStates/EmptyVault";
```

Props:

| Prop | Type | Default |
|---|---|---|
| `ctaHref` | `string` | `"/register"` |
| `ctaLabel` | `string` | `"Secure your first file"` |
| `className` | `string` | — |

Example:

```tsx
<EmptyVault
  ctaHref="/launch"
  ctaLabel="Upload your first file"
/>
```

The component displays:

- A lock icon.
- An empty vault heading.
- Supporting information.
- An optional call-to-action link.

It also provides a `data-testid="empty-vault"` attribute.

The component is imported directly from its file rather than through the current EmptyStates barrel export.

## 11. Search NoResultsState Component

File:

```text
frontend/components/search/NoResultsState.tsx
```

Import:

```tsx
import NoResultsState from "@/components/search/NoResultsState";
```

Props:

| Prop | Type | Description |
|---|---|---|
| `query` | `string` | Optional search query |
| `className` | `string` | Optional CSS classes |
| `onClearFilters` | `() => void` | Optional clear-filters callback |

Example:

```tsx
<NoResultsState
  query="certificate-123"
  onClearFilters={() => {
    // Reset search filters.
  }}
/>
```

The component:

- Displays a search icon.
- Provides a descriptive no-results heading.
- Shows the search term when supplied.
- Provides an optional clear-filters button.
- Uses `role="status"`.
- Provides `data-testid="search-no-results"`.

## 12. Recommended State Management Pattern

A typical data-driven feature should distinguish between loading, successful data, empty results, and errors.

Simplified example:

```tsx
"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import EmptyState from "@/components/ui/EmptyStates";

interface Item {
  id: string;
  name: string;
}

export function ItemsSection() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadItems() {
      try {
        setLoading(true);
        setError(null);

        // Replace with the existing feature service.
        const response = await fetch("/api/items", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Unable to load items.");
        }

        const result = (await response.json()) as Item[];

        setItems(result);
      } catch (err) {
        if (
          err instanceof Error &&
          err.name === "AbortError"
        ) {
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "An unexpected error occurred."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadItems();

    return () => controller.abort();
  }, []);

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <p role="alert">
        {error}
      </p>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title="No items found"
        description="Items will appear here when they become available."
      />
    );
  }

  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>
          {item.name}
        </li>
      ))}
    </ul>
  );
}
```

This is an illustrative pattern. Production features should use their existing service functions and actual response types rather than introducing a new endpoint or duplicating existing integrations.

## 13. Design Standards

### 13.1 Visual Consistency

Loading and empty-state components should follow the existing design system.

Maintain:

- Consistent border radii.
- Existing spacing conventions.
- Existing typography.
- Theme-aware background colors.
- Consistent icon sizing.
- Appropriate visual hierarchy.

Prefer the existing shared components instead of introducing duplicate visual implementations.

### 13.2 Skeleton Layout

A skeleton should resemble the approximate structure of the content that will eventually appear.

Examples:

| Final content | Appropriate skeleton |
|---|---|
| Text description | `TextSkeleton` |
| Card collection | `CardSkeleton` |
| Tabular data | `TableSkeleton` |
| Wizard form | `WizardSkeleton` |
| Dashboard assets | `DashboardAssetGridSkeleton` |
| Dashboard history | `DashboardHistorySkeleton` |

Avoid displaying unrelated skeleton layouts that do not resemble the expected content.

### 13.3 Loading Duration

Loading indicators should remain visible only while the relevant operation is pending.

Avoid:

- Permanently displaying skeletons after an unsuccessful request.
- Showing empty-state content before a request has completed.
- Replacing useful existing content with unnecessary loading placeholders.
- Allowing obsolete requests to overwrite newer results.

### 13.4 Responsive Behavior

Loading and empty states should remain readable on mobile, tablet, and desktop screens.

Preserve:

- Responsive spacing.
- Flexible widths.
- Appropriate text wrapping.
- Usable action buttons.
- Adequate touch targets.

## 14. Accessibility Standards

Loading and empty-state experiences should remain accessible.

Guidelines:

1. Use semantic HTML.
2. Preserve accessible button and link behavior.
3. Provide meaningful action labels.
4. Use `role="status"` for appropriate status information.
5. Use `role="alert"` for important errors.
6. Avoid communicating state through color alone.
7. Ensure keyboard-accessible recovery actions.
8. Maintain readable contrast in both themes.
9. Respect reduced-motion preferences when introducing animations.

The existing empty-state components use status semantics.

When creating new loading indicators, consider whether an appropriate live-region announcement is needed without repeatedly announcing every minor visual update.

## 15. Testing

Relevant test locations include:

```text
frontend/components/ui/__tests__/
├── dashboard-skeletons.test.tsx
├── shared-ui.test.tsx
└── EmptyStates/
```

The actual empty-state tests are located at:

```text
frontend/components/ui/EmptyStates/__tests__/emptystates.test.tsx
```

Other related tests include:

```text
frontend/__tests__/suspenseBoundaries.test.ts
```

When modifying loading or empty-state behavior, verify:

- Skeleton rendering.
- Configurable row or item counts.
- Empty-state content.
- Optional action behavior.
- Correct links.
- Accessible status roles.
- Error-state behavior.
- Loading-to-success transitions.

Run the frontend test suite from the repository root:

```bash
pnpm --filter web run test
```

## Development Guidelines

1. Reuse existing skeleton components.
2. Reuse existing empty-state components.
3. Keep loading, empty, and error states separate.
4. Preserve component interfaces.
5. Maintain accessibility.
6. Check both light and dark themes.
7. Preserve responsive behavior.
8. Add or update tests when changing behavior.

## Related Documentation

- [Shared UI Components](./SHARED-UI-COMPONENTS.md)
- [Frontend Accessibility Guidelines](./ACCESSIBILITY.md)
- [Frontend Directory Structure](./DIRECTORY_STRUCTURE.md)
- [Service Layer and Data Flow](./SERVICE-LAYER-DATA-FLOW.md)
