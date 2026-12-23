# SPV Decryption Viewer

This document explains the frontend lifecycle for requesting
asset decryption, handling decrypted content, rendering protected
media, and cleaning up browser resources.

## 1. Overview

The StellarProof frontend contains components for displaying
protected media and previewing decrypted asset content.

The viewer architecture separates:

- Decryption request confirmation.
- Decryption processing.
- Decrypted content state.
- Media type detection.
- Browser object URL creation.
- Secure media rendering.
- Error handling.
- Resource cleanup.

The main goal is to keep decrypted preview data in browser
memory rather than requiring a publicly accessible media URL.

## 2. Main File Structure

Relevant files:

\`\`\`text
frontend/
├── app/
│   └── vault/
│       └── page.tsx
│
├── components/
│   └── vault/
│       ├── DecryptionRequestModal.tsx
│       ├── DecryptionPreview.tsx
│       ├── SecureMediaViewer.tsx
│       ├── VaultActions.tsx
│       └── RotateKeyButton.tsx
│
└── services/
    └── kmsService.ts
\`\`\`

The components have different responsibilities and should
not be treated as one shared decryption implementation.

## 3. Decryption Lifecycle

The conceptual lifecycle is:

\`\`\`text
User selects protected asset
          |
          v
Request confirmation
          |
          v
Request decryption
          |
          v
Obtain decrypted content
          |
          v
Create browser Blob
          |
          v
SecureMediaViewer
          |
          v
Create temporary object URL
          |
          v
Render media
          |
          v
Close / replace / unmount
          |
          v
Revoke object URL
          |
          v
Clear sensitive component state
\`\`\`

The current frontend includes both a reusable request modal
and a mock decryption preview flow.

The presence of these components does not mean that every
vault interaction currently invokes a production KMS API.

## 4. Decryption Request Confirmation

Implementation:

\`\`\`text
frontend/components/vault/DecryptionRequestModal.tsx
\`\`\`

DecryptionRequestModal provides a confirmation interface
before a parent component initiates decryption.

Props:

| Prop | Purpose |
|---|---|
| open | Controls modal visibility |
| assetName | Name of the asset |
| loading | Indicates an active request |
| error | Displays a request error |
| onConfirm | Parent-owned confirmation callback |
| onClose | Parent-owned close callback |

The component does not directly request a KMS key or perform
cryptographic operations.

Instead, it delegates the actual operation to its parent
through onConfirm.

The confirm and cancel controls are disabled appropriately
while loading.

## 5. Current Decryption Preview Flow

Implementation:

\`\`\`text
frontend/components/vault/DecryptionPreview.tsx
\`\`\`

DecryptionPreview provides an interactive preview workflow.

Its internal states include:

- input
- decrypting
- preview

The current implementation uses local mock functions:

\`\`\`tsx
getEncryptedData(storageId)
decryptData(encryptedData, key)
\`\`\`

### 5.1 Retrieving Encrypted Data

getEncryptedData simulates retrieving encrypted content.

It currently returns mock bytes after simulated latency.

It is not a production storage retrieval integration.

### 5.2 Decryption

decryptData currently simulates AES-GCM decryption.

The mock implementation succeeds when the supplied passphrase
matches its configured demonstration value.

The actual production cryptographic operation is not implemented
by this mock function.

A real integration must use the appropriate secure key retrieval
and cryptographic service.

### 5.3 Successful Decryption

When decryption succeeds:

1. The decrypted ArrayBuffer is stored in component state.
2. The component changes to the preview state.
3. The content type is determined using the filename extension.
4. Supported media is converted into a Blob.
5. SecureMediaViewer receives the Blob.

### 5.4 Failed Decryption

When decryption fails:

- The decrypted content is not rendered.
- An error message is displayed.
- The component returns to the input state.
- The user can attempt another decryption.

Unexpected errors are handled separately from invalid credentials.

## 6. SecureMediaViewer

Implementation:

\`\`\`text
frontend/components/vault/SecureMediaViewer.tsx
\`\`\`

SecureMediaViewer receives decrypted content through its
blob property.

Important props:

| Prop | Purpose |
|---|---|
| blob | Decrypted media Blob |
| mimeType | Explicit MIME type |
| filename | Original filename |
| title | Display title |
| isLoading | Loading state |
| error | External decryption or fetching error |
| onClose | Optional close callback |
| watermarkText | Watermark content |
| className | Optional styling |

The viewer supports:

- Images.
- Videos.
- Audio.
- Documents.
- Unsupported media handling.

Media detection uses MIME type first and filename extensions
as a fallback.

## 7. Browser Object URL Lifecycle

The viewer uses the browser Blob URL API.

The object URL is created using:

\`\`\`tsx
URL.createObjectURL(blob)
\`\`\`

This creates a temporary browser URL referencing the Blob.

The generated URL is stored in React state and used as the
media source.

The viewer does not need to upload the decrypted Blob to
a public media host to render it.

### 7.1 Blob Changes

When the Blob changes:

- The previous media error is reset.
- Zoom is reset.
- The new Blob is processed.
- A new temporary object URL is generated.

When no Blob is available, the viewer clears the current
object URL state.

### 7.2 Cleanup

The viewer registers an effect cleanup function.

The cleanup revokes the generated object URL:

\`\`\`tsx
URL.revokeObjectURL(url)
\`\`\`

This happens when:

- The Blob changes.
- The viewer unmounts.

The cleanup prevents temporary object URLs from remaining
registered after the viewer no longer needs them.

The cleanup also handles unsupported browser environments
without allowing cleanup failures to crash the component.

## 8. Rendering States

The viewer supports several rendering states.

| State | Behavior |
|---|---|
| Loading | Displays a loading indicator |
| Error | Displays a decryption or rendering warning |
| Empty | Displays a message when no decrypted Blob exists |
| Image | Renders an image preview |
| Video | Renders video media |
| Audio | Renders audio media |
| Document | Displays supported document content |
| Unsupported | Displays a fallback state |

The media error handler provides feedback when the browser
cannot decode the supplied content.

The viewer also supports image zoom and a watermark overlay.

The security banner identifies the preview as decrypted
in browser memory.

## 9. Security and Privacy Considerations

The viewer is designed to avoid exposing decrypted content
through a permanent public media URL.

Important considerations:

1. Pass decrypted content through Blob objects.
2. Avoid persisting decrypted media unnecessarily.
3. Revoke object URLs when no longer required.
4. Clear component state when the preview is closed.
5. Avoid logging decrypted content or sensitive keys.
6. Do not assume that disabling right-click prevents copying
   or capturing displayed content.
7. Treat browser memory as temporary exposure, not as a
   complete security boundary.

The current viewer includes a context-menu restriction and
video download-control restrictions.

These are user-interface deterrents and must not be treated
as guaranteed protection against media extraction.

## 10. Closing and Resetting the Preview

DecryptionPreview provides a reset function that clears:

- Passphrase state.
- Decrypted ArrayBuffer state.
- Error state.
- Current workflow step.

Closing the preview invokes this reset behavior.

SecureMediaViewer independently handles object URL cleanup
through its React effect lifecycle.

These are complementary cleanup responsibilities.

The parent component clears its decrypted data while the
viewer releases its temporary browser URL.

## 11. KMS Integration Boundary

The frontend repository also contains:

\`\`\`text
frontend/services/kmsService.ts
\`\`\`

This service is part of the broader key-management integration
surface.

The DecryptionRequestModal itself does not call that service.

The current DecryptionPreview implementation uses mock
retrieval and decryption functions.

A production integration should connect the confirmation
callback to the appropriate authenticated key-management
workflow without exposing secret keys in the UI.

The frontend should receive only the decrypted data required
for previewing and should preserve the existing Blob rendering
and cleanup responsibilities.

## 12. Development Guidelines

When extending the decryption viewer:

1. Keep confirmation UI separate from decryption operations.
2. Keep key retrieval outside presentation components.
3. Avoid exposing sensitive key material in React state.
4. Preserve Blob-based media rendering.
5. Preserve object URL cleanup.
6. Handle asynchronous failures.
7. Reset preview state when closing the viewer.
8. Preserve media-type detection behavior.
9. Add tests for Blob changes and unmount cleanup.
10. Do not describe mock decryption as production cryptography.

## 13. Related Files

- \`components/vault/DecryptionRequestModal.tsx\`
- \`components/vault/DecryptionPreview.tsx\`
- \`components/vault/SecureMediaViewer.tsx\`
- \`components/vault/VaultActions.tsx\`
- \`services/kmsService.ts\`
- \`app/vault/page.tsx\`
