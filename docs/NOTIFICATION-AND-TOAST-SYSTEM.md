# Global Notification and Toast System

This document explains the global notification system used by the StellarProof frontend.

It covers the React Context API, notification types, provider integration, toast lifecycle, and usage within application components.

## 1. Overview

StellarProof uses a React Context-based toast notification system to provide feedback to users without requiring individual components to implement their own notification containers.

The primary implementation is located at:

```text
frontend/context/ToastContext.tsx
```

The provider is integrated into the root application layout:

```text
frontend/app/layout.tsx
```

The system allows descendant components to:

- Display notifications.
- Communicate successful operations.
- Report application errors.
- Display informational messages.
- Show loading notifications.
- Remove notifications programmatically.

## 2. Architecture

The notification system uses React Context and React state.

Its architecture consists of:

```text
RootLayout
└── ToastProvider
    ├── Application Components
    │   ├── Dashboard
    │   ├── Webhook Management
    │   ├── Verification Features
    │   └── Other Pages
    │
    └── Toast Notification Container
        └── Individual Toast Messages
```

The provider maintains the notification state and exposes notification methods through the `useToast()` hook.

Components inside the provider can access the same notification context.

## 3. Toast Types

The existing implementation supports four notification types.

```typescript
export type ToastType =
  | "success"
  | "error"
  | "info"
  | "loading";
```

| Type | Purpose |
|---|---|
| `success` | Confirms that an operation completed successfully |
| `error` | Communicates an error or failed operation |
| `info` | Displays general informational messages |
| `loading` | Indicates that an operation is in progress |

Each notification has an associated visual style.

The notification component uses Framer Motion for entry and exit animations and `clsx` for conditional styling.

## 4. Toast Data Structure

The notification interface is:

```typescript
interface Toast {
  id: string;
  type: "success" | "error" | "info" | "loading";
  message: string;
  duration?: number;
}
```

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique notification identifier |
| `type` | `ToastType` | Notification category |
| `message` | `string` | User-visible notification text |
| `duration` | `number` | Optional display duration in milliseconds |

The ID is generated internally when a notification is added.

The optional duration determines how long a notification remains visible.

The default duration is four seconds.

A duration of `Infinity` prevents automatic dismissal.

## 5. Toast Context API

The context exposes two primary methods:

```typescript
interface ToastContextType {
  addToast: (toast: Omit<Toast, "id">) => void;
  removeToast: (id: string) => void;
}
```

### 5.1 addToast()

Adds a notification to the global notification state.

Example:

```typescript
addToast({
  type: "success",
  message: "Operation completed successfully.",
});
```

The method:

1. Generates a notification ID.
2. Adds the notification to the existing toast collection.
3. Displays the notification.
4. Schedules automatic dismissal unless the duration is `Infinity`.

The default duration is four seconds.

A custom duration can be supplied:

```typescript
addToast({
  type: "info",
  message: "Your verification request is being processed.",
  duration: 8000,
});
```

To keep a notification visible until manually removed:

```typescript
addToast({
  type: "loading",
  message: "Processing your request...",
  duration: Infinity,
});
```

### 5.2 removeToast()

Removes a notification using its unique ID.

Example:

```typescript
removeToast(toastId);
```

This method filters the notification out of the existing state.

The notification container also provides a dismiss button for individual notifications.

## 6. useToast() Hook

The `useToast()` hook provides access to the global notification context.

Import it from:

```typescript
import { useToast } from "@/context/ToastContext";
```

Usage:

```tsx
"use client";

import { useToast } from "@/context/ToastContext";

export default function ExampleComponent() {
  const { addToast, removeToast } = useToast();

  const handleSuccess = () => {
    addToast({
      type: "success",
      message: "Your changes have been saved.",
    });
  };

  return (
    <button type="button" onClick={handleSuccess}>
      Save changes
    </button>
  );
}
```

The hook must be used inside a component rendered beneath the corresponding `ToastProvider`.

The existing provider throws an error when `useToast()` is used outside its provider.

## 7. Integrating the Toast Provider

The global provider is imported into:

```text
frontend/app/layout.tsx
```

The root layout imports the existing provider:

```tsx
import { ToastProvider } from "../context/ToastContext";
```

It wraps the application:

```tsx
<ThemeProvider>
  <ToastProvider>
    <WalletProvider>
      <WizardProvider>
        <QueryProvider>
          <AuthProvider>
            <ModalProvider>
              {children}
            </ModalProvider>
          </AuthProvider>
        </QueryProvider>
      </WizardProvider>
    </WalletProvider>
  </ToastProvider>
</ThemeProvider>
```

This integration makes the toast context available to application components beneath the provider.

Do not introduce another global provider merely to display notifications in a new page.

Reuse the existing context.

## 8. Notification Integration Example

The developer webhook management page demonstrates the use of the existing toast context.

Location:

```text
frontend/app/dashboard/developer/webhooks/page.tsx
```

The component imports:

```typescript
import { useToast } from "@/context/ToastContext";
```

It retrieves the notification method:

```typescript
const { addToast } = useToast();
```

After successfully creating a webhook, it displays:

```typescript
addToast({
  type: "success",
  message: "Webhook saved.",
});
```

This is an example of using global notifications after an asynchronous operation.

## 9. Automatic Dismissal and Animations

The notification provider manages the notification lifecycle.

When a toast is created:

1. A unique ID is generated.
2. The notification is added to state.
3. The notification container renders the toast.
4. Framer Motion animates its appearance.
5. A timeout removes the toast unless automatic dismissal is disabled.

The existing implementation uses:

- Framer Motion for animations.
- React state for notification management.
- `clsx` for conditional styling.
- A dismiss button for manual removal.

The notification container is positioned at the top-right of the viewport.

## 10. Accessibility

The notification container includes live-region attributes:

```tsx
<div
  aria-live="polite"
  aria-atomic="true"
>
```

These attributes help assistive technologies announce notification updates.

The toast component also provides a button for dismissing individual messages.

When introducing new notification types or modifying the notification container, preserve accessible notification behavior.

## 11. Important Implementation Considerations

1. Use the existing `useToast()` hook rather than implementing separate notification state.
2. Keep notification messages short and understandable.
3. Use the appropriate notification type for each operation.
4. Avoid displaying sensitive information in notification messages.
5. Use `duration: Infinity` only when manual dismissal is intended.
6. Remove persistent notifications when their corresponding operation finishes.
7. Avoid creating duplicate providers.
8. Keep notifications outside page-specific containers so they remain globally visible.
9. Preserve the existing accessibility attributes.

## 12. Existing Notification Implementations

The repository also contains:

```text
frontend/app/context/ToastContext.tsx
```

This is a separate Toast Context implementation with a different API and notification type definition.

The root application layout uses:

```text
frontend/context/ToastContext.tsx
```

Therefore, the latter is the primary provider to use when integrating new global toast notifications.

The project also includes `react-hot-toast`, which is used by the verification status hook.

These notification mechanisms should not be assumed to share the same Context API.

When modifying notification behavior, verify which implementation the importing component actually uses.

## 13. Testing and Validation

The notification implementation should be validated without introducing additional providers or changing the existing notification API.

Useful checks include:

- Confirming that the root provider renders successfully.
- Confirming that child components can access `useToast()`.
- Confirming that notifications are added and removed.
- Confirming that automatic dismissal works.
- Confirming that persistent notifications remain visible.
- Confirming that manual dismissal works.
- Confirming that notification styling and accessibility remain intact.

Run the frontend checks:

```bash
pnpm --filter web run lint
```

```bash
pnpm --filter web exec tsc --noEmit
```

```bash
pnpm --filter web run build
```

## 14. Related Source Files

| File | Responsibility |
|---|---|
| `frontend/context/ToastContext.tsx` | Primary global toast provider and context |
| `frontend/app/layout.tsx` | Root provider integration |
| `frontend/app/dashboard/developer/webhooks/page.tsx` | Existing toast integration example |
| `frontend/hooks/useVerificationStatus.ts` | Verification status notifications |
| `frontend/app/context/ToastContext.tsx` | Separate toast implementation |

## 15. Related Dependencies

The frontend already includes:

- React
- Framer Motion
- clsx
- react-hot-toast

No additional package installation is required for the documented global toast implementation.

## 16. Related References

- [React Context](https://react.dev/reference/react/createContext)
- [React useContext](https://react.dev/reference/react/useContext)
- [Framer Motion](https://motion.dev/)
- [WAI-ARIA Live Regions](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions)
