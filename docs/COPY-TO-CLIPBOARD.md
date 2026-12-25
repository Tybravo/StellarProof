
# Frontend Copy-to-Clipboard Utilities

## Overview

The StellarProof frontend displays cryptographic hashes, transaction identifiers, content identifiers (CIDs), and other values that users may need to copy.

The frontend provides a reusable `CopyToClipboard` component and a specialized `HashDisplay` component.

This document explains how these components work, how to use them, and how to preserve their existing behavior.

## 1. Relevant Files

```text
frontend/
├── components/
│   ├── spv/
│   │   └── HashDisplay.tsx
│   └── ui/
│       ├── CopyToClipboard.tsx
│       └── __tests__/
│           └── CopyToClipboard.test.tsx
```

### Component responsibilities

| File | Responsibility |
|---|---|
| `CopyToClipboard.tsx` | Reusable clipboard button |
| `HashDisplay.tsx` | Displays and copies SPV cryptographic hashes |
| `CopyToClipboard.test.tsx` | Tests clipboard component behavior |

## 2. CopyToClipboard Component

File:

```text
frontend/components/ui/CopyToClipboard.tsx
```

The component provides a reusable button for copying a string to the system clipboard.

### Import

```tsx
import CopyToClipboard from "@/components/ui/CopyToClipboard";
```

### Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `value` | `string` | Required | Exact string to copy |
| `label` | `string` | `"value"` | Accessible description of the copied value |
| `className` | `string` | `""` | Additional CSS classes |
| `feedbackDurationMs` | `number` | `2000` | Duration of success or failure feedback |

### Basic Usage

```tsx
import CopyToClipboard from "@/components/ui/CopyToClipboard";

export function TransactionHash({
  transactionHash,
}: {
  transactionHash: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <code className="break-all">
        {transactionHash}
      </code>

      <CopyToClipboard
        value={transactionHash}
        label="transaction hash"
      />
    </div>
  );
}
```

The component copies the exact supplied value without modifying or formatting it.

## 3. Copying Content Hashes

Cryptographic content hashes should be copied exactly as generated.

Example:

```tsx
import CopyToClipboard from "@/components/ui/CopyToClipboard";

export function ContentHash({
  hash,
}: {
  hash: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span>Content hash</span>

      <code className="break-all">
        {hash}
      </code>

      <CopyToClipboard
        value={hash}
        label="content hash"
      />
    </div>
  );
}
```

Do not:

- Remove leading or trailing characters.
- Change letter casing.
- Add prefixes that are not part of the original value.
- Copy a shortened visual representation instead of the complete hash.

The displayed value and copied value should represent the same underlying identifier.

## 4. Copying IPFS CIDs

Content identifiers can also use the reusable component.

Example:

```tsx
import CopyToClipboard from "@/components/ui/CopyToClipboard";

export function IpfsCid({
  cid,
}: {
  cid: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <code className="break-all">
        {cid}
      </code>

      <CopyToClipboard
        value={cid}
        label="IPFS CID"
      />
    </div>
  );
}
```

The example assumes that the CID has already been returned by the relevant storage operation.

The component does not validate the CID format or retrieve the underlying IPFS content. It only copies the supplied string.

## 5. Clipboard Implementation

The reusable component exports:

```tsx
copyTextToClipboard(text: string): Promise<boolean>
```

This helper attempts to use the browser's asynchronous Clipboard API.

Its primary implementation is:

```tsx
await navigator.clipboard.writeText(text);
```

When that API is unavailable or fails, the implementation attempts a legacy fallback using a temporary textarea and `document.execCommand("copy")`.

The helper returns:

| Result | Meaning |
|---|---|
| `true` | Clipboard operation succeeded |
| `false` | Clipboard operation failed or is unavailable |

The fallback is intended for browser compatibility. The modern Clipboard API should remain the preferred approach.

## 6. User Feedback

The component maintains three internal states:

```tsx
type CopyState = "idle" | "copied" | "failed";
```

| State | Display |
|---|---|
| `idle` | Copy icon |
| `copied` | Success check icon |
| `failed` | Error icon |

After an operation, the component displays feedback for the configured duration and then returns to its idle state.

The default duration is 2,000 milliseconds.

Example with a custom duration:

```tsx
<CopyToClipboard
  value={cid}
  label="IPFS CID"
  feedbackDurationMs={3000}
/>
```

## 7. Accessibility

The component provides:

- A descriptive `aria-label`.
- A descriptive button title.
- A native button element.
- A disabled state when the supplied value is empty.
- A screen-reader status announcement.
- Appropriate focus-visible styling.
- Accessible success and failure feedback.

The live status region uses:

```tsx
<span role="status" aria-live="polite">
  {statusText}
</span>
```

When integrating the component:

- Supply a meaningful label.
- Do not replace the native button with a non-interactive element.
- Preserve keyboard accessibility.
- Ensure copied information is understandable from its surrounding context.

## 8. Specialized HashDisplay Component

File:

```text
frontend/components/spv/HashDisplay.tsx
```

The component displays the two SPV cryptographic hashes:

- Content hash.
- Manifest hash.

### Import

```tsx
import HashDisplay from "@/components/spv/HashDisplay";
```

### Props

```tsx
export interface HashDisplayProps {
  contentHashHex: string;
  manifestHashHex: string;
}
```

### Usage

```tsx
import HashDisplay from "@/components/spv/HashDisplay";

export function VerificationHashes() {
  return (
    <HashDisplay
      contentHashHex="0123456789abcdef"
      manifestHashHex="abcdef0123456789"
    />
  );
}
```

The example values are illustrative only. Real application usage should pass the actual hashes produced by the verification flow.

### Existing Behavior

`HashDisplay`:

1. Renders the content hash.
2. Renders the manifest hash.
3. Provides a separate copy button for each hash.
4. Displays success feedback after copying.
5. Uses accessible button labels.

Unlike the general-purpose `CopyToClipboard` component, the current `HashDisplay` implementation performs its clipboard operation directly through `navigator.clipboard.writeText`.

Do not assume that both components share the same fallback implementation.

## 9. Choosing the Appropriate Component

| Requirement | Recommended component |
|---|---|
| Copy a transaction hash | `CopyToClipboard` |
| Copy an IPFS CID | `CopyToClipboard` |
| Copy a certificate identifier | `CopyToClipboard` |
| Copy a generic string | `CopyToClipboard` |
| Display content and manifest hashes together | `HashDisplay` |

Prefer reusing the general-purpose component instead of introducing another independent clipboard implementation.

For specialized components, preserve their existing public interfaces and visual behavior.

## 10. Error Handling

Clipboard operations can fail because of:

- Browser permission restrictions.
- Unsupported browser APIs.
- Insecure browser contexts.
- User or browser restrictions.
- Clipboard access failures.

Do not assume that clicking the copy button guarantees success.

The existing reusable component handles unsuccessful operations and displays failure feedback.

When building additional clipboard interactions, provide comparable feedback rather than silently ignoring failures.

## 11. Testing

Existing test location:

```text
frontend/components/ui/__tests__/CopyToClipboard.test.tsx
```

When modifying clipboard behavior, test:

- Successful copying.
- Failed clipboard operations.
- Legacy fallback behavior.
- Empty values.
- Accessible button labels.
- Success and failure feedback.
- Feedback reset behavior.

Run the frontend test suite from the repository root:

```bash
pnpm --filter web run test
```

## Development Guidelines

1. Reuse `CopyToClipboard` where possible.
2. Copy the complete original identifier.
3. Keep accessible labels meaningful.
4. Provide success and failure feedback.
5. Avoid duplicating clipboard logic.
6. Preserve existing component props.
7. Update tests when component behavior changes.

## Related Documentation

- [Shared UI Components](./SHARED-UI-COMPONENTS.md)
- [Frontend Accessibility Guidelines](./ACCESSIBILITY.md)
- [Service Layer and Data Flow](./SERVICE-LAYER-DATA-FLOW.md)

