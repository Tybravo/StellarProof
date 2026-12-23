# Webhook Event Payloads

This document describes the webhook event types supported by StellarProof, their JSON payload contracts, delivery headers, and signature verification requirements.

It provides developers with a reference for consuming and validating webhook notifications.

## 1. Overview

StellarProof sends HTTP POST requests to registered webhook endpoints when subscribed events occur.

The frontend allows developers to select which events they want to receive.

Frontend implementation:

```text
frontend/services/webhookService.ts
frontend/app/dashboard/developer/webhooks/page.tsx
```

Backend implementation:

```text
backend/src/types/verification.types.ts
backend/src/types/webhook.types.ts
backend/src/services/webhook.service.ts
backend/src/services/webhookRegistration.service.ts
```

## 2. Supported Event Types

StellarProof currently supports five webhook event types.

| Event type | Description |
|---|---|
| `job.created` | A new verification job has been created. |
| `verification.completed` | Verification has completed successfully. |
| `verification.failed` | Verification has failed. |
| `certificate.minted` | A certificate has been minted. |
| `kms.key_rotated` | A KMS key rotation operation has occurred. |

These values are defined by the backend `VerificationWebhookEvent` enum.

The frontend mirrors these event identifiers in `WEBHOOK_EVENTS`.

Event identifiers are case-sensitive and should be used exactly as documented.

## 3. Common Event Envelope

Webhook events use a common JSON structure.

```json
{
  "id": "EVENT_UUID",
  "type": "verification.completed",
  "occurredAt": "2026-12-23T10:00:00.000Z",
  "data": {
    "jobId": "VERIFICATION_JOB_ID",
    "contentHash": "SHA256_CONTENT_HASH",
    "status": "completed"
  }
}
```

### Envelope Properties

| Property | Type | Description |
|---|---|---|
| `id` | string | Unique event identifier. |
| `type` | string | Event type identifier. |
| `occurredAt` | string | Event creation timestamp in ISO 8601 format. |
| `data` | object | Event-specific payload. |

The `data` property changes depending on the event type.

The event identifier should be used for idempotency and duplicate-event detection.

## 4. Event Payload Contracts

### 4.1 Verification Job Created

Event:

```text
job.created
```

Description:

Indicates that a verification job has been created.

Payload:

```json
{
  "id": "EVENT_UUID",
  "type": "job.created",
  "occurredAt": "2026-12-23T10:00:00.000Z",
  "data": {
    "jobId": "VERIFICATION_JOB_ID",
    "contentHash": "SHA256_CONTENT_HASH",
    "status": "pending"
  }
}
```

Data properties:

| Property | Type | Required |
|---|---|---|
| `jobId` | string | Yes |
| `contentHash` | string | Yes |
| `status` | string | Yes |

The initial job status is represented by the verification status contract.

### 4.2 Verification Completed

Event:

```text
verification.completed
```

Description:

Indicates that a verification job has successfully completed.

Payload:

```json
{
  "id": "EVENT_UUID",
  "type": "verification.completed",
  "occurredAt": "2026-12-23T10:00:00.000Z",
  "data": {
    "jobId": "VERIFICATION_JOB_ID",
    "contentHash": "SHA256_CONTENT_HASH",
    "status": "completed",
    "certificateId": "CERTIFICATE_ID",
    "txHash": "STELLAR_TRANSACTION_HASH"
  }
}
```

Data properties:

| Property | Type | Required |
|---|---|---|
| `jobId` | string | Yes |
| `contentHash` | string | Yes |
| `status` | string | Yes |
| `certificateId` | string | No |
| `txHash` | string | No |

The certificate identifier and transaction hash are optional.

### 4.3 Verification Failed

Event:

```text
verification.failed
```

Description:

Indicates that a verification job has failed.

Payload:

```json
{
  "id": "EVENT_UUID",
  "type": "verification.failed",
  "occurredAt": "2026-12-23T10:00:00.000Z",
  "data": {
    "jobId": "VERIFICATION_JOB_ID",
    "contentHash": "SHA256_CONTENT_HASH",
    "status": "failed",
    "errorMessage": "Verification processing failed."
  }
}
```

Data properties:

| Property | Type | Required |
|---|---|---|
| `jobId` | string | Yes |
| `contentHash` | string | Yes |
| `status` | string | Yes |
| `errorMessage` | string | No |

The error message provides additional information about the failure when available.

### 4.4 Certificate Minted

Event:

```text
certificate.minted
```

Description:

Indicates that a certificate has been minted on the Stellar network.

Payload:

```json
{
  "id": "EVENT_UUID",
  "type": "certificate.minted",
  "occurredAt": "2026-12-23T10:00:00.000Z",
  "data": {
    "jobId": "VERIFICATION_JOB_ID",
    "contentHash": "SHA256_CONTENT_HASH",
    "certificateId": "CERTIFICATE_ID",
    "txHash": "STELLAR_TRANSACTION_HASH"
  }
}
```

Data properties:

| Property | Type | Required |
|---|---|---|
| `jobId` | string | Yes |
| `contentHash` | string | Yes |
| `certificateId` | string | Yes |
| `txHash` | string | No |

The transaction hash is optional.

### 4.5 KMS Key Rotated

Event:

```text
kms.key_rotated
```

Description:

Indicates that a KMS key rotation operation has occurred.

Payload:

```json
{
  "id": "EVENT_UUID",
  "type": "kms.key_rotated",
  "occurredAt": "2026-12-23T10:00:00.000Z",
  "data": {
    "keyVersion": "v2",
    "previousKeyVersion": "v1",
    "assetsReEncrypted": 150
  }
}
```

Data properties:

| Property | Type | Required |
|---|---|---|
| `keyVersion` | string | Yes |
| `previousKeyVersion` | string | Yes |
| `assetsReEncrypted` | number | Yes |

The `assetsReEncrypted` property indicates the number of assets re-encrypted during the rotation operation.

## 5. Verification Status Values

Verification events use the backend verification status contract.

| Status | Description |
|---|---|
| `pending` | Verification job has been created and is awaiting processing. |
| `processing` | Verification processing is underway. |
| `tee_verifying` | Trusted execution environment verification is underway. |
| `minting` | Certificate minting is underway. |
| `completed` | Verification has completed successfully. |
| `failed` | Verification has failed. |

Not every event contains a status property.

For example, `certificate.minted` uses certificate-specific information instead.

## 6. Webhook HTTP Request Headers

StellarProof sends webhook notifications using HTTP POST requests.

Content type:

```http
Content-Type: application/json
```

The queue delivery implementation also includes:

```http
X-StellarProof-Signature: t=UNIX_TIMESTAMP,v1=HMAC_SHA256_HEX
```

The signature header contains:

- `t`: Unix timestamp in seconds.
- `v1`: Hexadecimal HMAC-SHA256 digest.

The signature is calculated using the registration's signing secret and the exact serialized JSON request body.

The signed message is:

```text
<timestamp>.<raw-request-body>
```

## 7. Signature Verification

Webhook receivers should verify signatures before processing event data.

Verification must use the original request body bytes.

Do not parse and re-serialize the JSON before calculating the signature.

### Node.js Example

```ts
import crypto from "node:crypto";
import express from "express";

const app = express();

app.post(
  "/webhooks/stellarproof",
  express.raw({ type: "application/json" }),
  (req, res) => {
    const rawBody = req.body as Buffer;

    const header =
      req.header("X-StellarProof-Signature") ?? "";

    const match =
      /^t=(\d+),v1=([a-f0-9]{64})$/i.exec(header);

    if (!match) {
      return res.sendStatus(401);
    }

    const [, timestamp, receivedHex] = match;

    const age = Math.abs(
      Date.now() / 1000 - Number(timestamp)
    );

    if (age > 300) {
      return res.sendStatus(401);
    }

    const secret =
      process.env.STELLARPROOF_WEBHOOK_SECRET ?? "";

    if (!secret) {
      return res.sendStatus(500);
    }

    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${timestamp}.`)
      .update(rawBody)
      .digest();

    const received = Buffer.from(receivedHex, "hex");

    if (
      received.length !== expected.length ||
      !crypto.timingSafeEqual(received, expected)
    ) {
      return res.sendStatus(401);
    }

    const event = JSON.parse(rawBody.toString("utf8"));

    // Process event.id idempotently.

    return res.sendStatus(204);
  }
);
```

Register the raw-body webhook route before applying a global JSON body parser.

The example implements a five-minute timestamp tolerance.

## 8. Handling Duplicate Events

Webhook receivers should implement idempotent event processing.

The recommended approach is to store processed event IDs and reject or ignore events that have already been handled.

Example:

```ts
async function processWebhookEvent(event: {
  id: string;
  type: string;
  occurredAt: string;
  data: Record<string, unknown>;
}) {
  const alreadyProcessed =
    await isEventProcessed(event.id);

  if (alreadyProcessed) {
    return;
  }

  await handleEvent(event);

  await markEventProcessed(event.id);
}
```

The persistence functions in this example represent application-specific implementation.

The event ID should be protected by a unique database constraint or another atomic deduplication mechanism to prevent concurrent duplicate processing.

A retried delivery may contain the same event ID with a newly generated signature timestamp.

## 9. Recommended Receiver Behavior

Webhook consumers should:

1. Accept POST requests with JSON content.
2. Read the original request body.
3. Verify the signature.
4. Validate the event envelope.
5. Check the event ID for duplicates.
6. Process the event according to its type.
7. Persist the processing result.
8. Return a successful HTTP response after accepting the event.

Return a successful 2xx response when the event has been accepted.

Non-2xx responses are treated as failed delivery attempts by the sender.

## 10. Payload Size Considerations

Webhook payloads are subject to backend size limits.

The default maximum serialized payload size is 16,384 bytes.

The backend may shorten long string values to fit within the configured payload limit.

The resulting payload remains valid JSON and preserves the common event envelope properties.

Do not assume that arbitrary large payload fields will be delivered without modification.

## 11. Related Implementation Files

| File | Responsibility |
|---|---|
| `frontend/services/webhookService.ts` | Frontend event definitions |
| `frontend/app/dashboard/developer/webhooks/page.tsx` | Event subscription interface |
| `backend/src/types/verification.types.ts` | Supported webhook event identifiers |
| `backend/src/types/webhook.types.ts` | Typed event payload contracts |
| `backend/src/services/webhook.service.ts` | Event creation, queuing and delivery |
| `backend/src/utils/webhookPayload.ts` | Payload size handling |
| `backend/WEBHOOKS.md` | Backend webhook integration guide |

## 12. Related Documentation

- [Webhook Configuration](./WEBHOOK_CONFIGURATION.md)
- [Webhook Delivery Logs](./WEBHOOK_DELIVERY_LOGS.md)
- [API Key Lifecycle](./API_KEYS.md)
