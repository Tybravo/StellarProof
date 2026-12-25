
# Frontend Error Handling Strategy

## Overview

This document describes the error handling conventions used throughout the StellarProof frontend.

The objective is to ensure that application errors are handled consistently, users receive meaningful feedback, and unexpected failures do not unnecessarily interrupt the entire application.

The frontend uses Next.js, React, TypeScript, Zustand, and TanStack Query. Error handling should follow the conventions of these technologies while preserving the existing application architecture.

## 1. Error Handling Principles

Frontend error handling should follow these principles:

- Handle expected errors as close as possible to their source.
- Use `try/catch` for asynchronous operations that may fail.
- Provide clear and actionable messages to users.
- Avoid exposing private credentials, tokens, stack traces, or internal implementation details.
- Use React error boundaries to isolate unexpected rendering errors.
- Preserve application state when a recoverable operation fails.
- Log sufficient diagnostic information for developers.
- Avoid silently swallowing errors.
- Ensure loading and error states are properly reset.

## 2. Try/Catch Patterns

Use `try/catch` when executing operations that may reject or throw an error.

Common examples include:

- API requests.
- File uploads.
- Content hashing.
- Stellar wallet interactions.
- Blockchain transactions.
- Verification submissions.
- Certificate generation.

### 2.1 Basic Pattern

```typescript
async function fetchVerification(
  requestId: string
): Promise<void> {
  try {
    const response = await fetch(
      `/api/verification/${requestId}`
    );

    if (!response.ok) {
      throw new Error(
        `Request failed with status ${response.status}`
      );
    }

    const result = await response.json();

    console.log("Verification result:", result);
  } catch (error: unknown) {
    console.error("Verification request failed:", error);

    throw error;
  }
}
```

The example demonstrates how to catch an asynchronous failure and preserve the error for the calling layer to handle.

In production application code, use the existing service and API conventions rather than introducing duplicate request implementations.

### 2.2 Handling Unknown Errors

Use `unknown` when the error type cannot be guaranteed.

```typescript
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  return "An unexpected error occurred.";
}
```

Avoid using `any` for error values.

### 2.3 Handling API Errors

Always check the HTTP response status before treating an API response as successful.

```typescript
async function submitVerification(
  payload: Record<string, unknown>
): Promise<unknown> {
  try {
    const response = await fetch("/api/verify/submit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(
        `Verification request failed (${response.status}).`
      );
    }

    return await response.json();
  } catch (error: unknown) {
    console.error("Submission failed:", error);
    throw error;
  }
}
```

The endpoint above illustrates an API interaction pattern. Use the actual configured API service and endpoint contract when implementing application functionality.

## 3. React Error Boundaries

React error boundaries prevent certain rendering failures in a component subtree from crashing the entire interface.

The StellarProof verification feature already implements an error boundary:

```text
frontend/features/verification/components/
└── VerificationErrorBoundary.tsx
```

### 3.1 Existing Implementation

The existing `VerificationErrorBoundary`:

- Catches errors during rendering and component lifecycle processing.
- Uses `getDerivedStateFromError()` to update its error state.
- Uses `componentDidCatch()` for diagnostic logging.
- Provides a fallback interface when a component crashes.
- Supports `onError` and `onReset` callbacks.
- Supports `resetKeys` to clear a previously caught error.

### 3.2 Usage

Import the existing component:

```tsx
import VerificationErrorBoundary from
  "@/features/verification/components/VerificationErrorBoundary";
```

Example usage:

```tsx
<VerificationErrorBoundary
  onReset={() => {
    console.log("Verification flow reset");
  }}
>
  <VerificationComponent />
</VerificationErrorBoundary>
```

Use the existing component rather than creating multiple competing error boundary implementations.

### 3.3 Error Boundary Limitations

React error boundaries do not automatically catch:

- Errors inside event handlers.
- Errors from asynchronous callbacks.
- Errors from timers.
- Errors in server-side rendering.
- Errors thrown inside the boundary itself.

Use `try/catch` for asynchronous operations and event-handler failures.

Use Next.js route-level error handling where appropriate for application route failures.

## 4. User-Facing Error Messages

Error messages should explain what happened and what the user can do next.

Avoid displaying raw technical errors directly to users.

### Recommended Messages

| Situation | Recommended message |
|---|---|
| Network failure | Unable to connect. Check your internet connection and try again. |
| File upload failure | Your file could not be uploaded. Please try again. |
| Invalid file | The selected file is not supported. |
| Wallet unavailable | Unable to connect to your wallet. Check that your wallet is unlocked. |
| Transaction failure | The transaction could not be completed. Please try again. |
| Verification failure | Verification could not be completed. Review your submission and retry. |
| Unexpected failure | Something went wrong. Please try again. |

Messages should be:

- Clear and understandable.
- Relevant to the operation.
- Non-technical where possible.
- Actionable.
- Accessible to assistive technologies.

### 4.1 Accessible Error Messages

Use semantic elements and appropriate ARIA attributes.

```tsx
{error && (
  <p
    role="alert"
    className="text-sm text-red-600"
  >
    {error}
  </p>
)}
```

For non-urgent status updates, consider `role="status"` or an appropriate `aria-live` region.

Do not rely on color alone to communicate an error.

## 5. API and Service Error Handling

Keep API-related error handling within the appropriate service or feature layer.

Recommended responsibilities:

| Layer | Responsibility |
|---|---|
| API service | Performs requests and detects failures |
| Feature hook | Coordinates operations and application state |
| Component | Displays loading, success, and error feedback |
| Error boundary | Handles unexpected rendering failures |

Avoid duplicating API error-handling logic across unrelated components.

When an API response contains structured error information, validate the response before using its properties.

## 6. TanStack Query Error Handling

The frontend uses TanStack Query for server-state management.

Queries and mutations should expose their loading, success, and error states.

Example:

```tsx
const {
  data,
  isPending,
  isError,
  error,
} = useQuery({
  queryKey: ["verification"],
  queryFn: fetchVerification,
});

if (isPending) {
  return <p>Loading verification...</p>;
}

if (isError) {
  return (
    <p role="alert">
      Unable to load verification details.
    </p>
  );
}

return <div>{JSON.stringify(data)}</div>;
```

Use the actual query types and response contracts when implementing application functionality.

For mutations, handle failures through the mutation's error state or its configured callbacks.

## 7. Error Recovery and Retry

When an operation fails, determine whether it can safely be retried.

Examples:

- Network requests may be retried when appropriate.
- File uploads may require selecting the file again.
- Wallet connections may require reconnecting.
- Blockchain transactions should not be blindly resubmitted.
- Verification submissions should account for duplicate requests.

Before retrying a transaction or submission, check its current status where the existing API supports that operation.

Do not automatically repeat operations that may produce duplicate transactions or charges.

## 8. Logging and Debugging

Use `console.error()` for development diagnostics when appropriate.

Example:

```typescript
try {
  await performVerification();
} catch (error: unknown) {
  console.error(
    "Verification operation failed:",
    error
  );

  throw error;
}
```

Logging guidelines:

- Include meaningful operation context.
- Preserve the original error where appropriate.
- Avoid logging private keys, access tokens, credentials, or sensitive user content.
- Avoid exposing stack traces to end users.
- Use the project's established monitoring infrastructure when available.

## 9. Frontend Error Handling Checklist

Before submitting frontend changes, verify:

- [ ] Expected asynchronous failures are handled.
- [ ] API responses are checked for unsuccessful HTTP statuses.
- [ ] Error values use safe TypeScript types.
- [ ] Users receive meaningful error messages.
- [ ] Existing error boundaries are reused where appropriate.
- [ ] Loading states are cleared after failures.
- [ ] Recoverable operations provide an appropriate retry path.
- [ ] Duplicate transaction submissions are prevented where necessary.
- [ ] Sensitive information is not exposed.
- [ ] Important errors are logged appropriately.
- [ ] Relevant tests cover success and failure scenarios.

## Related Implementation Files

- `frontend/features/verification/components/VerificationErrorBoundary.tsx`
- `frontend/features/verification/components/WizardPageShell.tsx`
- `frontend/features/verification/store/wizard.store.ts`
- `frontend/features/verification/hooks/`
- `frontend/services/`
- `frontend/app/`

## Additional Resources

- [React Error Boundaries](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [Next.js Error Handling](https://nextjs.org/docs/app/getting-started/error-handling)
- [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview)
- [TypeScript](https://www.typescriptlang.org/docs/)
