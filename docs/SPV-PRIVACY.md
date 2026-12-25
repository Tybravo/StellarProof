
# SPV Privacy Options

## Overview

StellarProof supports different privacy considerations when handling digital assets and their associated verification information.

The frontend must distinguish between public verification workflows and workflows that use encryption and Key Management Service (KMS) capabilities.

The two approaches serve different purposes.

- Public workflows prioritize accessibility and independent verification.
- KMS-encrypted workflows prioritize confidentiality and controlled access to protected content.

This document explains their differences, frontend integration considerations, and security implications.

## 1. Privacy Architecture

StellarProof separates the storage and verification of digital content from the information recorded on the Stellar blockchain.

The main components include:

| Component | Responsibility |
| --- | --- |
| Frontend | Asset submission, privacy selection, and user interaction |
| IPFS / Pinata | Off-chain content storage |
| KMS | Encryption key management |
| Crypto Service | Browser-side AES-GCM cryptographic operations |
| Backend | API processing and access management |
| Soroban | On-chain verification and provenance records |

The frontend contains the following relevant implementations:

| File | Responsibility |
| --- | --- |
| `frontend/services/ipfsService.ts` | IPFS uploads through Pinata |
| `frontend/services/cryptoService.ts` | AES-GCM encryption and decryption utilities |
| `frontend/services/kmsService.ts` | KMS key rotation requests |
| `frontend/services/verificationService.ts` | Verification service integration |
| `frontend/services/assetService.ts` | Asset-related operations |

## 2. Public Verification Flow

The public flow is intended for content that creators want to make publicly accessible.

In this model, the asset is uploaded to decentralized storage and its associated verification information can be referenced independently.

### Characteristics

- Content is intended for public access.
- Public storage references can be shared.
- Verification information can be used by external applications.
- Public certificates can be accessed without requiring the viewer to possess the creator's wallet.
- No private decryption key is required to read content that is stored unencrypted.

### Frontend Upload Service

The frontend provides:

```typescript
uploadFileToIPFS(file: File)
```

Location:

`frontend/services/ipfsService.ts`

Example:

```typescript
import { uploadFileToIPFS } from "@/services/ipfsService";

async function uploadPublicAsset(file: File) {
  const result = await uploadFileToIPFS(file);

  if (!result.success || !result.cid) {
    throw new Error(
      result.error ?? "Unable to upload the asset."
    );
  }

  return result.cid;
}
```

The service uploads the supplied file through Pinata.

The manifest can also be uploaded using:

```typescript
uploadManifestToIPFS(manifest, filename)
```

### Public Flow Sequence

1. The creator selects a digital asset.
2. The frontend prepares the asset and associated metadata.
3. The frontend uploads the asset to IPFS through Pinata.
4. The storage service returns a content identifier (CID).
5. The manifest is uploaded or associated with the asset.
6. The frontend submits the relevant verification information.
7. The verification workflow produces the corresponding provenance information.
8. Public references can be used by viewers and external applications.

### Public Data Considerations

Public content should be treated as accessible to anyone who obtains its storage reference.

Contributors must not assume that an IPFS CID provides confidentiality.

A CID is a content identifier, not an access-control mechanism.

Do not upload sensitive personal information, confidential documents, or private media through the unencrypted public upload path.

## 3. KMS-Encrypted Privacy Flow

The encrypted flow is intended for assets whose contents should not be openly readable by anyone who obtains the storage reference.

Encryption protects the asset contents before they are stored or distributed.

StellarProof provides browser-side cryptographic utilities and KMS-related service integration.

### Encryption Responsibilities

The privacy architecture separates:

- Asset encryption.
- Encryption key management.
- Encrypted asset storage.
- Access authorization.
- Asset decryption.

The frontend cryptographic utilities use the Web Crypto API and AES-GCM.

Relevant implementation:

`frontend/services/cryptoService.ts`

### AES-GCM Encryption

The encryption utility exposes:

```typescript
encryptAesGcm(
  plaintext,
  key,
  additionalData?,
  providedIv?
)
```

The implementation uses:

- AES-GCM authenticated encryption.
- A 96-bit initialization vector.
- A 128-bit authentication tag.
- A 128-bit or 256-bit AES key.
- Optional additional authenticated data (AAD).

When no initialization vector is supplied, the utility generates a random 12-byte IV.

### Encrypted Payload Format

StellarProof's packed encrypted payload format is:

```text
[IV (12 bytes) | Ciphertext | Authentication Tag (16 bytes)]
```

The authentication tag allows AES-GCM to detect tampering or incorrect decryption credentials.

### Encryption Example

```typescript
import {
  encryptAesGcm
} from "@/services/cryptoService";

async function encryptAsset(
  plaintext: Uint8Array,
  key: CryptoKey
) {
  const result = await encryptAesGcm(
    plaintext,
    key
  );

  const encryptedBytes = new Uint8Array(
    result.iv.length + result.ciphertext.byteLength
  );

  encryptedBytes.set(result.iv, 0);

  encryptedBytes.set(
    new Uint8Array(result.ciphertext),
    result.iv.length
  );

  return encryptedBytes;
}
```

The example assumes that the caller already has an appropriately provisioned encryption key.

It does not implement KMS key provisioning or authorization.

### Decryption

The frontend provides:

```typescript
decryptPackedBlob(
  packedBlob,
  key,
  additionalData?
)
```

It also provides:

```typescript
decryptBlob(blob, key, additionalData?)
```

And:

```typescript
decryptBlobToText(payload, key, additionalData?)
```

Example:

```typescript
import {
  decryptPackedBlob
} from "@/services/cryptoService";

async function decryptAsset(
  encryptedBytes: Uint8Array,
  key: CryptoKey
) {
  return decryptPackedBlob(
    encryptedBytes,
    key
  );
}
```

Decryption must only occur after the user or authorized application has obtained the correct encryption key.

## 4. KMS Integration

The frontend KMS service is located at:

`frontend/services/kmsService.ts`

The currently exposed KMS operation includes key rotation.

### Key Rotation

The service provides:

```typescript
rotateKmsKey(userId, options?)
```

The endpoint is:

```http
POST /api/v1/kms/rotate/:userId
```

The request supports an optional asset identifier.

Example:

```typescript
import {
  rotateKmsKey
} from "@/services/kmsService";

async function rotateAssetKey(userId: string) {
  const result = await rotateKmsKey(userId, {
    assetId: "asset-123"
  });

  return result;
}
```

The result contains:

```typescript
interface RotateKeyResult {
  oldKeyVersion: string;
  newKeyVersion: string;
  assetsReEncrypted: number;
}
```

### Authenticated KMS Requests

The KMS service reads the JWT from the existing StellarProof session and includes it in the Authorization header when available.

```http
Authorization: Bearer <JWT_TOKEN>
```

The backend remains responsible for enforcing permissions and performing the authorized key-management operation.

### Important Implementation Boundary

The current frontend KMS service exposes key rotation, while `cryptoService.ts` exposes general AES-GCM cryptographic utilities.

These utilities should not be interpreted as a complete end-to-end KMS key-provisioning or private asset-access workflow.

The frontend must obtain keys and encryption metadata through an approved backend integration before implementing a complete private upload and retrieval journey.

Do not invent key retrieval endpoints or assume that the key-rotation endpoint returns encryption keys.

## 5. Public vs. KMS-Encrypted Comparison

| Property | Public Flow | KMS-Encrypted Flow |
| --- | --- | --- |
| Asset contents | Unencrypted | Encrypted before storage |
| Storage | IPFS / Pinata | Can store encrypted payloads |
| Confidentiality | Not provided | Depends on key protection |
| Decryption | Not required | Requires authorized key access |
| External verification | Public references | Public proof metadata can be verified |
| Access control | No content confidentiality | Depends on backend authorization and key policy |
| Key management | Not required for content reading | Required |
| Main use case | Public certificates and media | Confidential or restricted assets |

## 6. On-Chain and Off-Chain Privacy

Privacy must be considered independently at the storage and blockchain layers.

### On-Chain Data

Information recorded on Stellar should be considered publicly observable.

Do not place:

- Private encryption keys.
- Passwords.
- JWTs.
- Recovery phrases.
- Sensitive personal information.
- Confidential plaintext metadata.

An encrypted asset does not automatically make its on-chain metadata private.

### Off-Chain Data

Off-chain storage can contain either public assets or encrypted assets.

For confidential content:

1. Encrypt the asset before uploading it.
2. Store the encrypted payload.
3. Keep key material outside public storage.
4. Enforce access permissions through the backend.
5. Allow decryption only after authorization.

### Metadata Privacy

Even when the underlying asset is encrypted, metadata may remain visible.

Consider whether the following information should be exposed:

- Original filenames.
- Creator identity.
- Upload timestamps.
- Asset identifiers.
- Storage references.
- Content descriptions.

Avoid publishing sensitive metadata unnecessarily.

## 7. Security Best Practices

### Encryption

- Use authenticated encryption.
- Use unique, cryptographically random IVs for AES-GCM encryption.
- Never reuse an IV with the same AES-GCM key.
- Preserve the authentication tag.
- Validate the encrypted payload before decryption.
- Keep encryption keys separate from encrypted assets.

### Key Management

- Do not hardcode encryption keys.
- Do not commit encryption secrets.
- Do not expose private keys in frontend bundles.
- Use the backend KMS for approved key-management operations.
- Enforce user and asset-level authorization.
- Follow the backend's key-rotation policies.

### Storage

- Treat public IPFS content as publicly accessible.
- Do not assume that an unguessable CID provides privacy.
- Upload encrypted content when confidentiality is required.
- Ensure that confidential information is not included in public manifests.

### Verification

Public verification should not require disclosure of private content.

A verification process can operate on public proof information, hashes, and other permitted metadata without exposing the original plaintext asset.

## 8. Choosing the Appropriate Privacy Model

Use the public flow when:

- The creator intends the asset to be publicly accessible.
- The content is suitable for unrestricted distribution.
- Independent verification and public discovery are priorities.

Use the encrypted flow when:

- The asset contains confidential information.
- Access should be restricted.
- The creator needs controlled content distribution.
- The backend supports the required KMS key-management and authorization operations.

Do not treat encryption as a replacement for backend authorization.

## 9. Related Implementation Files

- `frontend/services/ipfsService.ts`
- `frontend/services/cryptoService.ts`
- `frontend/services/kmsService.ts`
- `frontend/services/verificationService.ts`
- `frontend/services/assetService.ts`
- `frontend/services/session.ts`
- `frontend/app/context/AuthContext.tsx`
