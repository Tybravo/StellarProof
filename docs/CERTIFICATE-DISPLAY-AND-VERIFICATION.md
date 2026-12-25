# Certificate Display and Verification

This document explains how StellarProof displays provenance certificates,
loads certificate information, presents cryptographic proof data, and
allows users to verify certificate signatures through the frontend.

## 1. Overview

The certificate interface provides a public-facing presentation of
provenance certificate information.

It is responsible for:

- Loading certificate information using a certificate identifier.
- Displaying certificate metadata.
- Presenting cryptographic hashes.
- Providing certificate verification links.
- Displaying a QR code for certificate access.
- Supporting certificate export actions.
- Handling loading, error, and retry states.
- Providing SPV proof information and manual signature verification
  through the verification interface.

The certificate implementation is organized around reusable React
components and service functions.

## 2. Main File Structure

Relevant files:

\`\`\`text
frontend/
├── app/
│   └── certificate/
│       └── [id]/
│           └── page.tsx
│
├── components/
│   ├── certificate/
│   │   ├── CertificateCard.tsx
│   │   ├── CertificateTemplate.tsx
│   │   ├── CertificateView.tsx
│   │   └── ExportActions.tsx
│   │
│   └── spv/
│       ├── HashDisplay.tsx
│       ├── ManualVerifier.tsx
│       ├── OracleSignature.tsx
│       ├── SpvResultsPanel.tsx
│       └── VerificationStatus.tsx
│
├── services/
│   └── certificate.ts
│
└── utils/
    └── verifySpvSignature.ts
\`\`\`

## 3. Certificate Route

The public certificate route is:

\`\`\`text
/certificate/[id]
\`\`\`

Implementation:

\`\`\`text
frontend/app/certificate/[id]/page.tsx
\`\`\`

The route accepts a dynamic certificate identifier through the
Next.js App Router.

The page:

1. Reads the certificate identifier from the route parameters.
2. Generates page metadata for the certificate.
3. Renders the CertificateView component.
4. Provides the page layout for certificate presentation.

The route uses asynchronous parameters:

\`\`\`tsx
interface PageProps {
  params: Promise<{ id: string }>;
}
\`\`\`

The certificate identifier is passed to CertificateView through
the certificateId prop.

## 4. Certificate Data Service

Implementation:

\`\`\`text
frontend/services/certificate.ts
\`\`\`

The service defines the certificate data contract.

### 4.1 ProvenanceCertificate

The certificate interface contains:

| Field | Description |
|---|---|
| id | Unique certificate identifier |
| ownerAddress | Stellar account associated with the certificate |
| mintedAt | Certificate minting timestamp |
| manifestHash | Hash of the associated manifest |
| contentHash | Hash of the verified content |
| attestationHash | Hash associated with the attestation |

TypeScript representation:

\`\`\`tsx
export interface ProvenanceCertificate {
  id: string;
  ownerAddress: string;
  mintedAt: string;
  manifestHash: string;
  contentHash: string;
  attestationHash: string;
}
\`\`\`

### 4.2 Fetching a Certificate

The service exposes:

\`\`\`tsx
fetchCertificate(id: string)
\`\`\`

The function returns a result containing either:

- The requested certificate data.
- An error message when the certificate cannot be found.

The current implementation uses an in-memory mock certificate
collection and simulated latency.

It is not yet a live Soroban contract or indexer request.

The exported interface provides a stable frontend contract for
a future production data integration.

### 4.3 Certificate Search

The service also provides:

\`\`\`tsx
searchCertificates(query, field)
\`\`\`

Supported search fields:

- id
- contentHash

Search matching is case-insensitive and supports partial matches.

The current search implementation also uses mock certificate data.

### 4.4 Verification URL

The helper:

\`\`\`tsx
getCertificateVerificationUrl(id)
\`\`\`

generates the public certificate URL.

It uses the current browser origin when available and falls back
to the configured public application URL.

## 5. Certificate Loading Flow

The certificate loading flow is:

\`\`\`text
User opens /certificate/[id]
          |
          v
CertificatePage
          |
          v
CertificateView
          |
          v
fetchCertificate(id)
          |
          v
CertificateCard
          |
          +------------------+
          |                  |
          v                  v
      Loading             Result
                             |
                    +--------+--------+
                    |                 |
                    v                 v
                 Success             Error
                    |                 |
                    v                 v
             Certificate UI       Error UI
                    |                 |
                    v                 v
             Export / QR           Retry
\`\`\`

### 5.1 CertificateView

Implementation:

\`\`\`text
frontend/components/certificate/CertificateView.tsx
\`\`\`

CertificateView manages:

- Certificate state.
- Loading state.
- Error state.
- Retry state.

It calls fetchCertificate whenever the certificate identifier
or retry key changes.

An effect cleanup flag prevents an outdated asynchronous result
from updating component state after the component has been
unmounted or the identifier has changed.

### 5.2 CertificateCard

Implementation:

\`\`\`text
frontend/components/certificate/CertificateCard.tsx
\`\`\`

CertificateCard receives:

| Prop | Purpose |
|---|---|
| certificate | Certificate data or null |
| isLoading | Controls the loading skeleton |
| error | Displays a user-safe error |
| onRetry | Requests another data load |

The component provides:

- Loading skeleton.
- Error presentation.
- Certificate information.
- Hash fields.
- Copy-to-clipboard actions.
- Certificate verification QR code.
- Export actions.

The certificate presentation is separated from data fetching
so that CertificateCard can be reused by other frontend features.

## 6. Cryptographic Proof Presentation

The SPV proof results interface is implemented through:

\`\`\`text
frontend/components/spv/SpvResultsPanel.tsx
\`\`\`

It reads SPV results from the verification wizard store.

The proof presentation requires:

- contentHashHex
- manifestHashHex

If either required hash is unavailable, the component displays
a message indicating that SPV proof data is not yet available.

When the required data exists, the component renders HashDisplay.

If both signatureHex and providerPublicKeyHex are available,
ManualVerifier is also rendered.

### 6.1 HashDisplay

Implementation:

\`\`\`text
frontend/components/spv/HashDisplay.tsx
\`\`\`

HashDisplay presents:

- Content hash.
- Manifest hash.

Each hash is displayed in a readable monospaced format.

Users can copy individual hash values using the clipboard API.

### 6.2 ManualVerifier

Implementation:

\`\`\`text
frontend/components/spv/ManualVerifier.tsx
\`\`\`

ManualVerifier allows users to inspect and verify proof data.

Inputs:

- Content hash.
- Oracle signature.
- Oracle public key.

The component delegates signature verification to:

\`\`\`text
frontend/utils/verifySpvSignature.ts
\`\`\`

The interface supports:

- Verification in progress.
- Valid proof result.
- Invalid proof result.
- Verification error messages.

The verification result is presented in the component without
requiring a page reload.

## 7. Certificate Export and Sharing

CertificateCard integrates ExportActions.

Relevant implementation:

\`\`\`text
frontend/components/certificate/ExportActions.tsx
\`\`\`

Certificate export functionality is kept separate from the
certificate data-loading component.

The certificate verification URL is also used to provide
a shareable certificate destination.

The QR code represents the public certificate URL, allowing
users to access the certificate through a compatible QR reader.

## 8. Loading and Error Conventions

The certificate interface uses explicit UI states.

| State | Expected behavior |
|---|---|
| Loading | Display certificate skeleton |
| Success | Display certificate information |
| Not found | Display an error message |
| Request failure | Display an error message |
| Retry | Trigger another certificate request |

Errors should remain understandable to users.

The certificate card should not display stale certificate
information as though it were the result of a failed request.

## 9. Development Guidelines

When extending certificate functionality:

1. Keep certificate data retrieval in services/certificate.ts.
2. Keep page routing in app/certificate/[id]/page.tsx.
3. Keep loading and retry management in CertificateView.
4. Keep reusable certificate presentation in CertificateCard.
5. Keep SPV proof presentation in components/spv/.
6. Reuse existing cryptographic verification utilities.
7. Avoid duplicating certificate interfaces.
8. Preserve the existing TypeScript contracts.
9. Add or update tests when changing certificate behavior.

## 10. Important Implementation Notes

The frontend currently contains mock certificate data.

A production blockchain integration should replace the internal
mock retrieval implementation without unnecessarily changing
the exported certificate interface or presentation components.

The presence of certificate hashes in the interface does not,
by itself, establish that every displayed certificate has been
independently verified on-chain.

Manual SPV signature verification and certificate retrieval
are separate operations.

## 11. Related Files

- \`app/certificate/[id]/page.tsx\`
- \`components/certificate/CertificateView.tsx\`
- \`components/certificate/CertificateCard.tsx\`
- \`components/certificate/ExportActions.tsx\`
- \`components/spv/SpvResultsPanel.tsx\`
- \`components/spv/HashDisplay.tsx\`
- \`components/spv/ManualVerifier.tsx\`
- \`services/certificate.ts\`
- \`utils/verifySpvSignature.ts\`
