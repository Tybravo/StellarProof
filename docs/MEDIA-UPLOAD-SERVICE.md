
# Media Upload Service

## 1. Overview

StellarProof provides frontend media selection, validation, preview, and hashing functionality as part of its verification workflow.

The primary wizard upload component is:

`frontend/features/verification/components/steps/UploadMedia.tsx`

Related implementation files include:

- `frontend/features/verification/mediaValidation.ts`
- `frontend/features/verification/components/steps/MediaUploadStep.tsx`
- `frontend/utils/hashing.ts`
- `frontend/features/verification/store/wizard.store.ts`

The frontend uses browser APIs to select files, generate image previews, and calculate SHA-256 hashes.

File selection and local hashing are separate from uploading the file to IPFS or another configured storage provider.

## 2. Supported File Formats

The primary wizard component defines the following accepted formats:

| Category | Extensions |
|---|---|
| Images | `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`, `.bmp` |
| Documents | `.pdf` |
| JSON manifests/data | `.json` |
| XML manifests/data | `.xml` |
| Text files | `.txt`, `.csv`, `.md` |

The accepted types are configured in `UploadMedia.tsx`.

The component uses `react-dropzone` with a single-file selection configuration.

### Additional Upload Component

The reusable `MediaUploadStep.tsx` component uses a separate validation configuration.

Its default accepted categories include:

- Images: PNG, JPG, JPEG, GIF, WebP, SVG, BMP, HEIC
- Videos: MP4, MOV, AVI, WebM, MKV
- PDF documents

This component is configurable through its `accept` property.

Do not assume that both upload components accept identical formats.

## 3. File Size Limits

The reusable media validation module defines:

```typescript
export const DEFAULT_MAX_MEDIA_SIZE =
  50 * 1024 * 1024;
```

This is equivalent to 50 MiB (approximately 50 MB).

The `MediaUploadStep` component uses this limit by default.

The reusable validation function also supports custom limits:

```typescript
validateMediaFile(file, {
  maxSize: 50 * 1024 * 1024,
});
```

### Important Implementation Note

The primary wizard's `UploadMedia.tsx` currently configures its accepted extensions but does not apply the reusable 50 MiB validation function directly.

Therefore, the 50 MiB default must not be interpreted as an enforced limit across every upload component.

For the reusable media validation component, the following conditions are checked:

1. The file must not be empty.
2. The file must not exceed the configured maximum size.
3. The file MIME type or filename extension must match an accepted type.

## 4. File Validation

The reusable validation module is:

`frontend/features/verification/mediaValidation.ts`

### Validation Functions

#### `isAcceptedMediaType()`

Checks whether the file matches one of the accepted MIME types or extensions.

#### `validateMediaFile()`

Validates the selected file against the configured size and type restrictions.

Example:

```typescript
const result = validateMediaFile(file);

if (!result.accepted) {
  console.error(result.error);
}
```

The result has the following structure:

```typescript
interface MediaValidationResult {
  accepted: boolean;
  error: string | null;
}
```

The validation module supports custom configuration through:

```typescript
interface MediaValidationOptions {
  maxSize?: number;
  accept?: Record<string, string[]>;
}
```

## 5. Upload Flow

The primary wizard media selection flow follows these stages.

### Step 1: Select a File

The user selects or drops a file into the upload area.

The component uses `react-dropzone` to handle file selection.

### Step 2: Generate Preview

For image files, the component creates a browser object URL:

```typescript
URL.createObjectURL(file);
```

The URL is used to display a local preview.

The previous preview URL is revoked when replacing or removing the file.

### Step 3: Save File Metadata

The selected file metadata is stored through the Zustand action:

```typescript
setUploadFile({
  name: file.name,
  size: file.size,
  type: file.type,
  previewUrl,
});
```

The store does not retain the original browser `File` object in `FileInfo`.

### Step 4: Calculate SHA-256

The frontend calculates the content hash using:

`frontend/utils/hashing.ts`

The component invokes:

```typescript
hashFile(file, onProgress);
```

The hash is calculated locally through the Web Crypto API.

No server round-trip is required for this hash calculation.

### Step 5: Update Progress

The hashing callback updates the wizard store:

```typescript
setHashProgress(percent);
```

The hashing state is controlled through:

```typescript
setIsHashing(true);
setIsHashing(false);
```

### Step 6: Save the Content Hash

After successful hashing:

```typescript
setContentHash(hash);
```

The hash is stored in the wizard content state.

The wizard marks the media step as valid after successful hashing.

### Step 7: Handle Errors

If hashing fails:

- An error message is displayed.
- The content hash is cleared.
- The media step is marked invalid.

The user can retry the operation.

## 6. SHA-256 Hashing

The hashing implementation is located at:

`frontend/utils/hashing.ts`

It exports:

```typescript
export async function hashFile(
  file: File,
  onProgress?: ProgressCallback
): Promise<string>;
```

The output is a lowercase hexadecimal SHA-256 digest.

The digest contains 64 hexadecimal characters.

### Hashing Strategy

The implementation uses a 2 MiB chunk size:

```typescript
const CHUNK_SIZE = 2 * 1024 * 1024;
```

For files at or below this threshold, the file is read into an ArrayBuffer and hashed directly.

For larger files, the implementation reads file slices sequentially, reports progress, and combines the chunks before calling Web Crypto's SHA-256 digest operation.

The chunked implementation improves responsiveness by yielding to the event loop between reads. It still assembles the complete input before digesting; it is not a true incremental SHA-256 implementation.

## 7. Upload State and IPFS Integration

The Zustand store maintains these upload-related properties:

| Property | Purpose |
|---|---|
| `mediaCid` | Media storage reference |
| `manifestCid` | Manifest storage reference |
| `isIpfsUploading` | Indicates active IPFS upload |
| `ipfsError` | Stores an upload error |

The store exposes:

```typescript
setMediaCid(cid);
setManifestCid(cid);
setIpfsUploadState({
  isUploading: true,
  error: null,
});
```

When a CID is updated, the corresponding setter clears the IPFS uploading flag and previous IPFS error.

Changing the selected media file also clears existing media and manifest CIDs.

Changing the manifest clears the manifest CID.

The storage upload operation itself is separate from local file selection and SHA-256 calculation.

## 8. File Removal and Replacement

The primary wizard upload component provides a reset action.

Resetting the selected file:

- Revokes the existing preview URL.
- Clears the selected file metadata.
- Clears the content hash.
- Resets hash progress.
- Clears hashing state.
- Marks the media step invalid.

Replacing a file also clears previously stored CIDs through the store's `setUploadFile` action.

## 9. Usage Example

```typescript
import { hashFile } from '@/utils/hashing';

async function calculateFileHash(file: File) {
  const hash = await hashFile(file, (progress) => {
    console.log(`Hashing: ${progress}%`);
  });

  console.log('SHA-256:', hash);

  return hash;
}
```

## 10. Security and Operational Considerations

- Browser-side hashing does not itself upload or persist the original file.
- A SHA-256 digest identifies file content but does not establish the identity of its creator.
- Object URLs should be revoked when they are no longer required.
- File type and size validation should be enforced at the relevant upload boundary.
- Client-side validation should not replace backend validation.
- Storage CIDs should only be saved after successful storage operations.
- Sensitive files should follow the application's encryption and access-control workflow.

## 11. Related Source Files

- `features/verification/components/steps/UploadMedia.tsx`
- `features/verification/components/steps/MediaUploadStep.tsx`
- `features/verification/mediaValidation.ts`
- `features/verification/types/wizard.types.ts`
- `features/verification/store/wizard.store.ts`
- `utils/hashing.ts`

## 12. Maintenance Notes

When changing upload behavior:

1. Update the relevant accepted MIME types and extensions.
2. Keep size validation consistent across upload entry points.
3. Update hashing progress and error handling where necessary.
4. Revoke preview object URLs when files are removed or replaced.
5. Update the corresponding upload tests.
6. Keep frontend validation consistent with backend storage restrictions.
