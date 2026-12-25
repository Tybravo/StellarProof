
# Manifest Generator

## 1. Overview

The StellarProof frontend provides functionality for creating, uploading, parsing, and hashing verification manifests.

The manifest workflow supports two input methods:

1. Uploading an existing JSON or XML manifest.
2. Generating a JSON manifest through the frontend manifest generator.

The primary wizard component is:

`frontend/features/verification/components/steps/UploadManifest.tsx`

The dynamic manifest generator is implemented in:

`frontend/components/ManifestGeneratorModal.tsx`

Related files:

- `frontend/services/manifestUseCases.ts`
- `frontend/utils/manifestValidation.ts`
- `frontend/utils/crypto.ts`
- `frontend/features/verification/store/wizard.store.ts`

## 2. Manifest Input Methods

### 2.1 Upload Existing Manifest

Users can upload an existing manifest file.

The accepted extensions are:

- `.json`
- `.xml`

The component reads the file using:

```typescript
const fileContent = await file.text();
```

It then determines the format using the filename extension.

For JSON files, the component calls:

```typescript
JSON.parse(content);
```

For XML files, it uses the browser's `DOMParser` to detect parsing errors.

Invalid manifest content is rejected.

### 2.2 Generate a New Manifest

Users can select the Create New Manifest option.

This opens:

`frontend/components/ManifestGeneratorModal.tsx`

The generator allows users to add and remove key-value pairs dynamically.

Each pair contains:

```typescript
type KeyValuePair = {
  key: string;
  value: string;
};
```

The generator begins with one empty key-value pair.

Users can add additional pairs or remove the last pair.

## 3. Manifest Use Cases

The available manifest templates are defined in:

`frontend/services/manifestUseCases.ts`

The service provides predefined categories:

- Creative
- Business
- Identity
- Legal
- Academic

Examples of available use cases include:

- Artwork
- Photography
- Music
- Video
- Supply Chain
- Business Contract
- Digital Identity
- Professional Credentials
- Legal Document
- Intellectual Property
- Research Paper
- Academic Certificate

Each use case contains descriptive information and a template definition.

The template provides a title, description, category, icon, and suggested fields.

The current service returns mock data through an asynchronous service interface.

## 4. Dynamic Key-Value Generation

The generator stores its entries in a local React state array.

Example:

```typescript
const [pairs, setPairs] = useState<KeyValuePair[]>([
  { key: '', value: '' }
]);
```

Users can:

- Add key-value pairs.
- Edit existing keys.
- Edit corresponding values.
- Remove the last pair.
- View a live JSON preview.

### Duplicate Key Validation

Duplicate keys are checked using:

`frontend/utils/manifestValidation.ts`

The generator uses:

```typescript
useDuplicateKeyValidation(rows);
```

The validation result contains:

```typescript
interface ManifestKeyValidationResult {
  errors: Record<string, string | null>;
  hasDuplicates: boolean;
}
```

Duplicate keys prevent manifest generation.

Keys are trimmed before the generated object is constructed.

Values are also trimmed before insertion.

Empty keys are skipped during generation.

## 5. JSON Output

The dynamic generator converts the key-value pairs into a JavaScript object.

It then serializes the object using:

```typescript
JSON.stringify(manifestObj, null, 2);
```

This produces formatted JSON with two-space indentation.

Example input:

| Key | Value |
|---|---|
| creator | StellarProof |
| assetType | Digital Artwork |
| description | Original artwork |
| version | 1.0.0 |

Example output:

```json
{
  "creator": "StellarProof",
  "assetType": "Digital Artwork",
  "description": "Original artwork",
  "version": "1.0.0"
}
```

The generated JSON is downloaded as:

`manifest.json`

The generator also invokes its `onGenerated` callback with the JSON string.

## 6. XML Support

The manifest upload workflow accepts XML files.

XML parsing is performed with:

```typescript
const parser = new DOMParser();

const doc = parser.parseFromString(
  content,
  'application/xml'
);
```

The component checks for a `parsererror` element.

If parsing fails, the manifest is rejected and an error is displayed.

### Important Distinction

The current dynamic key-value generator produces JSON only.

XML support currently applies to uploading and parsing existing XML manifests.

The generator does not currently provide an XML export mode.

## 7. Manifest Hash Generation

After a manifest is uploaded or generated, the frontend computes its SHA-256 hash.

The implementation is located in:

`frontend/utils/crypto.ts`

The exported function is:

```typescript
export async function computeSHA256(
  text: string
): Promise<string>;
```

It performs the following operations:

1. Converts the input string into UTF-8 bytes using `TextEncoder`.
2. Passes the bytes to the Web Crypto API.
3. Calculates a SHA-256 digest.
4. Converts the digest into lowercase hexadecimal characters.

The resulting hash contains 64 hexadecimal characters.

Example:

```typescript
const hash = await computeSHA256(
  JSON.stringify({ creator: 'StellarProof' })
);
```

The function hashes the exact string supplied to it.

Whitespace, property ordering, and formatting can therefore affect the result.

## 8. Deterministic Hashing

The manifest hash is deterministic for identical input bytes.

The following conditions must be satisfied for two calculations to produce the same digest:

- Identical manifest content.
- Identical character encoding.
- Identical serialization and formatting.

For example, these JSON strings represent equivalent data but are not identical byte sequences:

```json
{"creator":"StellarProof"}
```

```json
{
  "creator": "StellarProof"
}
```

Their SHA-256 hashes will differ.

The current implementation does not perform canonical JSON serialization before hashing.

Therefore, deterministic hashing means hashing identical serialized content, not automatically normalizing semantically equivalent JSON documents.

## 9. Saving Generated Manifest Data

The generated manifest is passed back to the wizard through the `onGenerated` callback.

The `UploadManifest.tsx` component then:

1. Parses the generated JSON.
2. Calculates its SHA-256 hash.
3. Determines the generated filename from the selected use case.
4. Calculates the UTF-8 byte size.
5. Updates the Zustand wizard store.
6. Marks the manifest step as valid.
7. Closes the generator modal.

The store action is:

```typescript
setManifest(manifest, manifestHash);
```

The stored manifest uses the following structure:

```typescript
interface ManifestData {
  content: string;
  format: 'json' | 'xml';
  fileName: string;
  fileSize: number;
}
```

The manifest hash is stored separately in `manifestHash`.

Updating the manifest clears the previous manifest CID.

## 10. Error Handling

The manifest workflow handles:

- Invalid JSON.
- Invalid XML.
- Unsupported file extensions.
- Duplicate generator keys.
- Manifest processing failures.
- Hash calculation failures.

When uploaded manifest parsing fails:

- The error is displayed.
- The manifest is cleared.
- The manifest step is marked invalid.

When generated manifest processing fails, the error is displayed and the existing wizard manifest is not replaced by an invalid generated result.

## 11. Usage Example

```typescript
import { computeSHA256 } from '@/utils/crypto';

async function generateManifestHash(
  manifestContent: string
) {
  return computeSHA256(manifestContent);
}
```

## 12. Related Source Files

- `components/ManifestGeneratorModal.tsx`
- `features/verification/components/steps/UploadManifest.tsx`
- `features/verification/components/ManifestGeneratorForm.tsx`
- `features/verification/schemas/manifest.schema.ts`
- `features/verification/store/wizard.store.ts`
- `services/manifestUseCases.ts`
- `utils/manifestValidation.ts`
- `utils/crypto.ts`

## 13. Maintenance Notes

When extending the manifest generator:

1. Keep JSON serialization consistent with the intended output format.
2. Prevent duplicate keys.
3. Preserve existing upload and generator callbacks.
4. Validate generated content before storing it.
5. Recalculate the manifest hash whenever content changes.
6. Keep generated file metadata consistent with the actual serialized content.
7. Update relevant manifest tests.
8. Do not describe XML generation as supported unless an XML serializer is implemented.
