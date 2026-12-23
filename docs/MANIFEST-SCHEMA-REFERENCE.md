
# Manifest Schema Reference

## 1. Overview

StellarProof uses manifest metadata to describe digital content and provide information associated with verification and provenance.

The frontend contains multiple manifest-related structures.

This document distinguishes between:

1. The Zod manifest form schema.
2. The dynamic key-value JSON generator.
3. The uploaded manifest representation.
4. The manifest hash stored by the verification wizard.

The primary Zod schema is:

`frontend/features/verification/schemas/manifest.schema.ts`

## 2. Zod Manifest Form Schema

The frontend defines:

```typescript
export const manifestSchema = z.object({
  title: z
    .string()
    .min(1, { message: 'Title is required' })
    .max(100, {
      message: 'Title must be 100 characters or less'
    }),

  description: z
    .string()
    .min(1, {
      message: 'Description is required'
    })
    .max(500, {
      message: 'Description must be 500 characters or less'
    }),

  version: z
    .string()
    .min(1, {
      message: 'Version is required'
    })
    .regex(/^\d+\.\d+\.\d+$/, {
      message: 'Version must follow semantic versioning (e.g., 1.0.0)'
    }),

  author: z
    .string()
    .min(1, {
      message: 'Author name or address is required'
    }),
});
```

The inferred TypeScript type is:

```typescript
export type ManifestFormData =
  z.infer<typeof manifestSchema>;
```

## 3. Schema Fields

| Field | Type | Required | Validation |
|---|---|---|---|
| `title` | string | Yes | 1–100 characters |
| `description` | string | Yes | 1–500 characters |
| `version` | string | Yes | Semantic version format |
| `author` | string | Yes | Non-empty string |

### 3.1 Title

The title describes the manifest.

Rules:

- Must be a string.
- Cannot be empty.
- Maximum length is 100 characters.

Validation messages:

- `Title is required`
- `Title must be 100 characters or less`

### 3.2 Description

The description provides additional information about the manifest.

Rules:

- Must be a string.
- Cannot be empty.
- Maximum length is 500 characters.

Validation messages:

- `Description is required`
- `Description must be 500 characters or less`

### 3.3 Version

The version identifies the manifest form's declared version.

Rules:

- Must be a non-empty string.
- Must follow the three-part numeric format.

The validation pattern is:

```regex
^\d+\.\d+\.\d+$
```

Valid examples:

```text
1.0.0
1.2.0
2.10.5
```

Invalid examples:

```text
1
1.0
v1.0.0
1.0.0-beta
```

The current schema validates the numeric three-part format. It does not implement the complete semantic-versioning specification, including prerelease or build metadata.

### 3.4 Author

The author identifies the person or address associated with the manifest.

Rules:

- Must be a string.
- Cannot be empty.

The current schema does not enforce a Stellar address format.

## 4. Manifest Form Usage

The form schema is consumed by:

`frontend/features/verification/components/ManifestGeneratorForm.tsx`

It uses React Hook Form and the Zod resolver.

Example:

```typescript
const form = useForm<ManifestFormData>({
  resolver: zodResolver(manifestSchema),
});
```

The form registers the following fields:

- `title`
- `description`
- `version`
- `author`

Validation errors are exposed through React Hook Form's `formState.errors`.

The current form's submission handler logs the validated data. It should not be confused with the separate dynamic manifest generator workflow.

## 5. Dynamic Generator Schema

The dynamic generator is implemented in:

`frontend/components/ManifestGeneratorModal.tsx`

Unlike the four-field Zod form, this generator accepts dynamic key-value pairs.

Its internal structure is:

```typescript
type KeyValuePair = {
  key: string;
  value: string;
};
```

The generator:

1. Accepts user-defined keys.
2. Accepts corresponding string values.
3. Checks for duplicate keys.
4. Trims keys and values.
5. Skips empty keys.
6. Builds a JavaScript object.
7. Serializes the object as formatted JSON.

The current generator does not automatically enforce the four-field Zod schema.

## 6. Uploaded Manifest Representation

The wizard represents an uploaded manifest using:

`frontend/features/verification/types/wizard.types.ts`

The interface is:

```typescript
export interface ManifestData {
  content: string;
  format: 'json' | 'xml';
  fileName: string;
  fileSize: number;
}
```

| Property | Type | Description |
|---|---|---|
| `content` | string | Original manifest text |
| `format` | `'json' \| 'xml'` | Manifest format |
| `fileName` | string | Original or generated filename |
| `fileSize` | number | Manifest size in bytes |

The content is retained as a string rather than converted into a single rigid application-wide object schema.

## 7. Manifest Validation Rules

### JSON

The upload component parses JSON using:

```typescript
JSON.parse(content);
```

Invalid JSON syntax results in a parsing error.

The current upload parser does not apply the Zod four-field form schema to every uploaded JSON file.

### XML

XML is parsed using the browser's `DOMParser`.

Malformed XML is rejected when the parser returns a `parsererror` element.

The current frontend does not define a separate comprehensive XML XSD schema.

### Dynamic Generator

The generator checks for duplicate keys.

Duplicate keys prevent generation.

Empty keys are skipped during object construction.

The current generator stores values as strings.

## 8. Manifest Hash Reference

The manifest hash is calculated using:

`frontend/utils/crypto.ts`

The implementation exports:

```typescript
computeSHA256(text: string): Promise<string>;
```

The function:

1. Encodes text using UTF-8.
2. Calculates SHA-256 through Web Crypto.
3. Converts the result into lowercase hexadecimal.

The hash output has 64 hexadecimal characters.

The hash is stored separately from the manifest content.

The wizard content state contains:

```typescript
manifest: ManifestData | null;
manifestHash: string | null;
```

The hash represents the exact serialized text supplied to the hashing function.

Changes to whitespace, formatting, or property ordering can produce a different digest.

## 9. Schema Versioning

The Zod form schema contains a required `version` field.

Its current validation accepts three numeric components:

```text
MAJOR.MINOR.PATCH
```

Example:

```text
1.0.0
```

This is a validated manifest field, not an independently enforced application-wide schema version.

The dynamic key-value generator does not automatically insert a version field.

The uploaded manifest representation also does not independently enforce a particular version.

Applications consuming manifests should validate their expected structure and version at the appropriate boundary.

## 10. Example Zod Form Data

```json
{
  "title": "Digital Artwork",
  "description": "Original digital artwork provenance record",
  "version": "1.0.0",
  "author": "GXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
}
```

The example illustrates the Zod form fields. It is not a declaration that every uploaded JSON manifest must have this exact structure.

## 11. Related Source Files

- `features/verification/schemas/manifest.schema.ts`
- `features/verification/types/wizard.types.ts`
- `features/verification/components/ManifestGeneratorForm.tsx`
- `features/verification/components/steps/UploadManifest.tsx`
- `components/ManifestGeneratorModal.tsx`
- `utils/manifestValidation.ts`
- `utils/crypto.ts`

## 12. Maintenance Notes

When modifying manifest structures:

1. Update the relevant Zod schema.
2. Update inferred TypeScript types where required.
3. Preserve compatibility with existing manifest upload behavior.
4. Keep JSON and XML parsing responsibilities explicit.
5. Update manifest hash calculations if serialization changes.
6. Document schema version changes.
7. Add tests for new validation rules.
8. Avoid introducing undocumented required fields into existing uploaded manifests.
