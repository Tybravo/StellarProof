# Soroban XDR Event Parsing Utilities

This document explains how StellarProof parses Soroban smart contract events, converts XDR values into application-readable data, and validates supported event schemas.

The implementation is maintained in:

```text
frontend/utils/parseSorobanEvents.ts
```

Related tests:

```text
frontend/utils/__tests__/parseSorobanEvents.test.ts
```

## 1. Overview

Soroban contract events are represented using Stellar XDR values. These values are not always directly suitable for frontend application logic.

StellarProof provides `parseSorobanEvents()` to decode supported contract events and transform them into structured, JSON-friendly TypeScript objects.

The utility currently supports three event categories:

- `VerificationRequest`
- `Attestation`
- `CertificateMinted`

The parser also validates event metadata, required payload fields, hashes, and Stellar addresses.

## 2. Importing the Utility

Import the parser and its associated types from the existing utility module:

```typescript
import {
  parseSorobanEvents,
  parseVerificationRequestEvent,
  SorobanEventParseError,
  type SorobanEventEnvelope,
  type ParsedSorobanEvent,
} from "@/utils/parseSorobanEvents";
```

The parser accepts an array of `SorobanEventEnvelope` objects.

## 3. Event Envelope Schema

Every event passed to the parser follows this interface:

```typescript
export interface SorobanEventEnvelope {
  id: string;
  ledger: number;
  txHash: string;
  contractId?: string;
  topic: xdr.ScVal[];
  value: xdr.ScVal;
}
```

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique event identifier |
| `ledger` | `number` | Ledger sequence associated with the event |
| `txHash` | `string` | Transaction hash |
| `contractId` | `string` | Optional emitting contract identifier |
| `topic` | `xdr.ScVal[]` | XDR-encoded event topics |
| `value` | `xdr.ScVal` | XDR-encoded event payload |

The parser uses Stellar SDK conversion utilities to decode the topic and payload values.

## 4. Supported Event Schemas

### 4.1 VerificationRequest

This event represents a verification request submitted to a Soroban contract.

Recognized topic names:

- `VerificationRequest`
- `VerificationRequestEvent`

Expected payload fields:

| Field | Accepted names | Expected value |
|---|---|---|
| Request ID | `request_id`, `requestId`, `id` | Non-negative integer |
| Content hash | `content_hash`, `contentHash` | Exactly 32 bytes |
| State | `state` | Optional string |

Parsed result:

```typescript
export interface ParsedVerificationRequestEvent {
  type: "VerificationRequest";
  eventId: string;
  ledger: number;
  transactionHash: string;
  contractId?: string;
  requestId: string;
  contentHashHex: string;
  state?: string;
}
```

Example:

```json
{
  "type": "VerificationRequest",
  "eventId": "000001-0000000001",
  "ledger": 1234,
  "transactionHash": "abababab...",
  "requestId": "42",
  "contentHashHex": "000102030405...",
  "state": "Pending"
}
```

The content hash is converted into a lowercase hexadecimal string.

The request ID is returned as a string to avoid losing integer precision during JavaScript number conversion.

### 4.2 Attestation

This event represents an attestation submitted by the verification provider.

Recognized topic names:

- `Attestation`
- `attestation`

Expected payload fields:

| Field | Type | Description |
|---|---|---|
| `request_id` or `requestId` | Integer | Associated verification request |
| `provider` | 32-byte value | Provider identifier |
| `tee_hash` or `teeHash` | 32-byte value | Trusted execution environment hash |

Parsed result:

```typescript
export interface ParsedAttestationEvent {
  type: "Attestation";
  eventId: string;
  ledger: number;
  transactionHash: string;
  contractId?: string;
  requestId: string;
  providerHex: string;
  teeHashHex: string;
}
```

Both byte values are normalized into lowercase hexadecimal strings.

### 4.3 CertificateMinted

This event represents a successfully minted provenance certificate.

Recognized topic names:

- `CertificateMinted`
- `certificate_minted`

Expected payload fields:

| Field | Accepted names | Expected value |
|---|---|---|
| Owner | `owner` | Valid Stellar public or contract address |
| Certificate ID | `certificate_id`, `certificateId` | Non-negative integer |
| Manifest hash | `manifest_hash`, `manifestHash` | Non-empty string |

Parsed result:

```typescript
export interface ParsedCertificateMintedEvent {
  type: "CertificateMinted";
  eventId: string;
  ledger: number;
  transactionHash: string;
  contractId?: string;
  owner: string;
  certificateId: string;
  manifestHash: string;
}
```

The owner must be a valid Stellar Ed25519 public key or contract address.

## 5. Unified Event Type

The parser returns a discriminated union:

```typescript
export type ParsedSorobanEvent =
  | ParsedVerificationRequestEvent
  | ParsedAttestationEvent
  | ParsedCertificateMintedEvent;
```

The `type` property identifies the event category.

This allows TypeScript to narrow the event type safely:

```typescript
function handleSorobanEvent(event: ParsedSorobanEvent) {
  switch (event.type) {
    case "VerificationRequest":
      console.log(event.requestId);
      console.log(event.contentHashHex);
      break;

    case "Attestation":
      console.log(event.providerHex);
      console.log(event.teeHashHex);
      break;

    case "CertificateMinted":
      console.log(event.certificateId);
      console.log(event.owner);
      break;
  }
}
```

## 6. Using parseSorobanEvents()

The main utility accepts a readonly array of event envelopes and returns the successfully decoded supported events.

Example:

```typescript
const parsedEvents = parseSorobanEvents(events);

parsedEvents.forEach((event) => {
  switch (event.type) {
    case "VerificationRequest":
      console.log("Verification request:", event.requestId);
      break;

    case "Attestation":
      console.log("Attestation received:", event.teeHashHex);
      break;

    case "CertificateMinted":
      console.log("Certificate minted:", event.certificateId);
      break;
  }
});
```

The parser:

1. Validates the event envelope.
2. Decodes event topics.
3. Identifies the supported event category.
4. Decodes the event payload.
5. Validates required fields.
6. Converts supported values into readable representations.
7. Returns parsed events in their original input order.

Unknown event topics are skipped.

## 7. Parsing an Individual Verification Request

The utility also exposes `parseVerificationRequestEvent()` for callers that only need to process verification request events.

Example:

```typescript
const parsedEvent = parseVerificationRequestEvent(event);

if (parsedEvent) {
  console.log(parsedEvent.requestId);
  console.log(parsedEvent.contentHashHex);
}
```

The function returns `null` when the event does not contain a recognized verification request topic.

Malformed supported events produce a parsing error.

## 8. Error Handling

The parser uses `SorobanEventParseError` to report invalid event data.

```typescript
export class SorobanEventParseError extends Error {
  constructor(eventId: string, detail: string) {
    super(`Soroban event ${eventId}: ${detail}`);
    this.name = "SorobanEventParseError";
  }
}
```

Example:

```typescript
try {
  const parsedEvents = parseSorobanEvents(events);

  console.log(parsedEvents);
} catch (error) {
  if (error instanceof SorobanEventParseError) {
    console.error("Unable to parse Soroban event:", error.message);
  } else {
    console.error("Unexpected event processing error:", error);
  }
}
```

The parser follows a fail-closed approach for malformed supported events.

Examples of invalid data include:

- Missing event identifiers.
- Missing transaction hashes.
- Invalid ledger values.
- Malformed XDR topics or payloads.
- Missing required fields.
- Hashes that are not exactly 32 bytes.
- Invalid Stellar addresses.
- Invalid certificate identifiers.

An invalid supported event throws an error rather than silently returning incomplete data.

## 9. Important Implementation Details

### Integer handling

Request IDs and certificate IDs are converted to strings.

This prevents precision loss when working with large blockchain integer values.

### Hash handling

32-byte values are converted to lowercase hexadecimal strings.

String representations must contain exactly 64 hexadecimal characters.

### Stellar address validation

The certificate owner field accepts valid Stellar Ed25519 public keys and contract addresses.

### Unknown events

Events outside the three supported categories are ignored.

### Event ordering

The returned array preserves the order of supported events in the input array.

## 10. Testing

The existing test suite is:

```text
frontend/utils/__tests__/parseSorobanEvents.test.ts
```

Run the parser tests using:

```bash
pnpm --filter web exec jest utils/__tests__/parseSorobanEvents.test.ts --runInBand
```

The tests cover:

- Verification request decoding.
- Attestation decoding.
- Certificate minting event decoding.
- Mixed event batches.
- Unknown event handling.
- Invalid event envelopes.
- Malformed hashes.
- Invalid Stellar addresses.
- Error handling.

## 11. Related Source Files

| File | Responsibility |
|---|---|
| `frontend/utils/parseSorobanEvents.ts` | Event decoding and validation |
| `frontend/utils/__tests__/parseSorobanEvents.test.ts` | Parser tests |
| `frontend/hooks/usePollContractEvents.ts` | Contract event polling |
| `frontend/hooks/usePollAttestation.ts` | Attestation event polling |

## 12. Official References

- [Stellar Developers](https://developers.stellar.org/)
- [Soroban Smart Contracts](https://developers.stellar.org/docs/build/smart-contracts/overview)
- [Stellar JavaScript SDK](https://stellar.github.io/js-stellar-sdk/)
