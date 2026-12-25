# Verification Job Status Model and Transitions

This document explains the verification job lifecycle used by StellarProof.

It describes the available verification states, valid state transitions, terminal conditions, timeline tracking, failure handling, and how frontend applications should interpret job statuses.

## 1. Overview

StellarProof processes verification jobs through a defined state machine.

Each verification job has a current status representing its position in the verification workflow.

The backend defines the authoritative status model in:

```text
backend/src/types/verification.types.ts
```

The job model persists the status and its transition history.

The frontend should use the backend status values when displaying verification progress.

## 2. Available Verification States

The verification workflow defines six lifecycle states.

| Status | Description | Terminal? |
|---|---|---|
| `pending` | Verification job has been created and is awaiting processing | No |
| `processing` | Verification processing has started | No |
| `tee_verifying` | Trusted Execution Environment attestation is being verified | No |
| `minting` | The verification result is progressing through certificate minting | No |
| `completed` | Verification has completed successfully | Yes |
| `failed` | Verification has failed | Yes |

These values are defined by the backend `VerificationStatus` enum.

## 3. Standard Verification Lifecycle

The normal successful lifecycle is:

```text
pending
   |
   v
processing
   |
   v
tee_verifying
   |
   v
minting
   |
   v
completed
```

A verification job may also transition to `failed` from any non-terminal state.

The complete transition model is:

```text
pending
  |----> processing
  |
  |----> failed

processing
  |----> tee_verifying
  |
  |----> failed

tee_verifying
  |----> minting
  |
  |----> failed

minting
  |----> completed
  |
  |----> failed
```

The `completed` and `failed` states are terminal.

## 4. Valid State Transitions

The backend defines permitted transitions through `VALID_TRANSITIONS`.

| Current state | Allowed next states |
|---|---|
| `pending` | `processing`, `failed` |
| `processing` | `tee_verifying`, `failed` |
| `tee_verifying` | `minting`, `failed` |
| `minting` | `completed`, `failed` |
| `completed` | None |
| `failed` | None |

A transition that is not present in the valid transition map must not be treated as a valid lifecycle operation.

### Important rules

1. A job begins in `pending`.
2. Processing advances through the defined verification stages.
3. A job can enter `failed` when a stage cannot complete.
4. A job that reaches `completed` cannot transition again.
5. A job that reaches `failed` cannot transition again.
6. Terminal jobs cannot be restarted through the existing state machine.

The backend remains responsible for enforcing these rules.

## 5. Understanding Each Stage

### 5.1 Pending

The `pending` state represents a newly created verification job that has not yet entered active processing.

The job record is available for subsequent processing.

### 5.2 Processing

The `processing` state indicates that the verification worker has started handling the job.

The job is no longer simply awaiting initial processing.

### 5.3 TEE Verifying

The `tee_verifying` state represents the Trusted Execution Environment attestation stage.

This stage is associated with attestation information such as:

- TEE attestation hash.
- TEE signature.
- Trusted code measurement hash.

These fields provide information about the attestation process.

### 5.4 Minting

The `minting` state represents the certificate minting stage.

The verification workflow may associate Stellar transaction information with this stage.

### 5.5 Completed

The `completed` state indicates successful completion of the verification workflow.

Depending on the verification result, certificate information and Stellar transaction details may be available.

This is a terminal state.

### 5.6 Failed

The `failed` state indicates that the verification workflow could not complete successfully.

The job may include an `errorMessage` describing the failure.

This is also a terminal state.

## 6. State Transition Timeline

StellarProof maintains a timeline of verification job transitions.

Each timeline entry contains:

| Field | Description |
|---|---|
| `stage` | Verification status entered |
| `at` | Timestamp of the transition |
| `actor` | Component responsible for the transition |
| `txHash` | Optional Stellar transaction hash associated with an on-chain stage |

The supported timeline actors are:

```text
worker
oracle
user
```

Timeline information is useful for:

- Tracking verification progress.
- Reviewing the order of processing stages.
- Understanding when a transition occurred.
- Auditing verification activity.
- Displaying historical progress in frontend interfaces.

Timeline entries should be treated as historical records of transitions rather than editable frontend state.

## 7. Job Status in the Developer API

The Developer API exposes the current job status through:

```http
GET /api/v1/developer/jobs
```

Individual job details are available through:

```http
GET /api/v1/developer/jobs/{id}
```

The job-list endpoint supports filtering by the following actual verification status values:

```text
pending
processing
tee_verifying
minting
completed
failed
```

Example:

```http
GET /api/v1/developer/jobs?status=tee_verifying
```

Example response:

```json
{
  "success": true,
  "data": [
    {
      "_id": "665f1f0d8f1d4d3a4f2d7c10",
      "ownerPublicKey": "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
      "contentHash": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      "status": "tee_verifying",
      "createdAt": "2026-12-23T10:00:00.000Z",
      "updatedAt": "2026-12-23T10:05:00.000Z"
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20,
  "totalPages": 1
}
```

The response values are illustrative.

## 8. Status Aggregation in Usage Statistics

The developer usage-summary endpoint groups verification statuses into normalized reporting categories.

The endpoint is:

```http
GET /api/v1/developer/usage/summary
```

The normalized reporting categories are:

| Reporting category | Meaning |
|---|---|
| `queued` | Fallback category for statuses not otherwise mapped |
| `running` | Jobs mapped from active verification stages |
| `succeeded` | Successfully completed jobs |
| `failed` | Failed jobs |

The current aggregation implementation maps statuses as follows:

| Verification status | Usage summary category |
|---|---|
| `pending` | `running` |
| `processing` | `running` |
| `tee_verifying` | `running` |
| `minting` | `running` |
| `completed` | `succeeded` |
| `failed` | `failed` |

**Important:** `queued`, `running`, and `succeeded` are usage-summary categories, not additional persisted verification statuses.

In particular, the current usage-summary implementation maps `pending` to `running`. Do not assume that `pending` appears under the `queued` summary count.

## 9. Frontend Status Display Recommendations

Frontend applications should display verification states consistently.

Recommended labels:

| Backend value | Suggested frontend label |
|---|---|
| `pending` | Pending |
| `processing` | Processing |
| `tee_verifying` | Verifying Attestation |
| `minting` | Minting Certificate |
| `completed` | Completed |
| `failed` | Failed |

### Display recommendations

- Use a neutral indicator for pending jobs.
- Use a progress indicator for active processing.
- Display attestation progress during `tee_verifying`.
- Display certificate minting progress during `minting`.
- Display a success indicator for `completed`.
- Display a clear error indicator for `failed`.

Always use the actual status returned by the backend.

Do not infer a successful verification from transaction submission alone.

## 10. Failure Handling

When a job transitions to `failed`, the backend can store a human-readable failure reason in:

```text
errorMessage
```

Frontend applications should:

1. Detect the `failed` status.
2. Display an appropriate failure indicator.
3. Present the available error message safely.
4. Preserve the job identifier for troubleshooting.
5. Avoid displaying the job as active or successful.
6. Avoid assuming that the job can be restarted.

A failed job is terminal under the current transition model.

## 11. Terminal State Handling

The terminal statuses are:

```text
completed
failed
```

Once a job reaches either state, no further status transition is permitted by the defined state machine.

Frontend applications should treat these statuses as completed lifecycle outcomes.

For polling or event-driven interfaces:

- Continue tracking non-terminal jobs.
- Stop active status tracking after receiving a terminal status, subject to the behavior of the integration being used.
- Preserve the final result for display.
- Handle temporary network interruptions without incorrectly changing the displayed job status.

## 12. Webhook Events

The verification system also defines webhook event types associated with job activity.

| Event | Description |
|---|---|
| `job.created` | Verification job created |
| `verification.completed` | Verification completed |
| `verification.failed` | Verification failed |
| `certificate.minted` | Certificate minted |
| `kms.key_rotated` | KMS key rotated |

These events allow integrations to receive relevant notifications without continuously requesting job information.

A webhook event is a notification, not an additional verification status.

## 13. Important Integration Considerations

### Backend is authoritative

The backend verification state machine is the source of truth.

Frontend applications should not independently advance a job through verification states.

### Status values must remain consistent

Use the backend enum values when comparing or displaying statuses.

Avoid introducing alternative persisted status names such as `success`, `done`, or `queued` unless the backend explicitly supports them.

### Transaction submission is not completion

A successful Stellar transaction submission does not necessarily mean that the full verification lifecycle has reached `completed`.

Use the appropriate verification job and status interfaces to determine the actual result.

### Terminal states are immutable

Do not implement frontend actions that assume a completed or failed job can be restarted through the existing lifecycle.

## 14. Related Documentation

- [API Job Management](./API-JOB-MANAGEMENT.md)
- [SDK Integration Guide](./SDK-INTEGRATION.md)
- [Interactive API Documentation](./INTERACTIVE-API-DOCS.md)
- [Frontend Getting Started](./GETTING_STARTED.md)

## 15. Source References

The implementation described in this guide is maintained in:

- `backend/src/types/verification.types.ts`
- `backend/src/models/verificationJob.model.ts`
- `backend/src/services/developerJob.service.ts`
- `backend/src/routes/developer.routes.ts`
- `backend/src/controllers/developer.controller.ts`
- `frontend/services/verificationService.ts`
- `frontend/features/verification/PROCESSING_INTEGRATION.md`
