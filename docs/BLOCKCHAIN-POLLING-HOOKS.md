# Blockchain Polling Hooks

This document explains how StellarProof monitors Soroban contract events, attestation submissions, and verification status updates through its frontend React hooks.

The frontend uses polling and Server-Sent Events (SSE) to receive blockchain-related updates.

## 1. Overview

The polling and update hooks are maintained in:

```text
frontend/hooks/
```

The main implementations are:

| Hook | Responsibility |
|---|---|
| `usePollAttestation` | Monitors Soroban events for an attestation |
| `usePollContractEvents` | Monitors contract events associated with a verification transaction |
| `useVerificationStatus` | Periodically retrieves verification status |
| `useSpvUpdates` | Receives verification updates through Server-Sent Events |

These hooks manage their own subscriptions, timers, loading states, and cleanup behavior.

## 2. usePollAttestation

**File:** `frontend/hooks/usePollAttestation.ts`

This hook monitors Soroban contract events for an attestation associated with a specific verification request.

### Import

```typescript
import { usePollAttestation } from "@/hooks/usePollAttestation";
```

### Options

```typescript
export interface UsePollAttestationOptions {
  requestId: string | null;
  contractId?: string;
  rpcUrl?: string;
  intervalMs?: number;
  timeoutMs?: number;
  enabled?: boolean;
}
```

| Option | Default | Description |
|---|---|---|
| `requestId` | Required | Verification request identifier |
| `contractId` | Environment configuration | Soroban contract identifier |
| `rpcUrl` | Configured Soroban testnet RPC URL | RPC endpoint |
| `intervalMs` | `4000` | Delay between polling attempts |
| `timeoutMs` | `120000` | Maximum polling duration |
| `enabled` | `true` | Enables or disables polling |

### Returned values

```typescript
interface UsePollAttestationResult {
  attestation: AttestationEvent | null;
  isPolling: boolean;
  error: string | null;
  hasTimedOut: boolean;
  retry: () => void;
}
```

| Property | Description |
|---|---|
| `attestation` | Decoded matching attestation or `null` |
| `isPolling` | Indicates whether polling is active |
| `error` | Latest polling error |
| `hasTimedOut` | Indicates that the polling deadline was reached |
| `retry` | Resets the polling state and starts another attempt |

### Usage

```tsx
const {
  attestation,
  isPolling,
  error,
  hasTimedOut,
  retry,
} = usePollAttestation({
  requestId,
  contractId,
  intervalMs: 4000,
  timeoutMs: 120000,
  enabled: true,
});
```

### Polling behavior

The hook:

1. Creates a Soroban RPC server using the configured RPC URL.
2. Retrieves the latest ledger when polling begins.
3. Requests contract events using the configured contract ID.
4. Filters for recognized attestation topics.
5. Decodes matching events.
6. Compares the decoded request ID with the requested ID.
7. Updates the attestation state when a match is found.
8. Updates the verification stage to `Attested`.
9. Stops polling after a matching attestation is received.

If no matching event is found, another polling attempt is scheduled after the configured interval.

The default polling interval is four seconds.

The default timeout is two minutes.

Polling errors are recorded and another attempt is scheduled using the same configured interval.

The hook does not implement exponential backoff.

## 3. usePollContractEvents

**File:** `frontend/hooks/usePollContractEvents.ts`

This hook monitors Soroban contract events associated with a submitted verification transaction.

It verifies that the event payload matches the original verification request.

### Import

```typescript
import {
  usePollContractEvents,
} from "@/hooks/usePollContractEvents";
```

### Event payload

```typescript
export interface VerificationRequestEvent {
  mediaCid: string;
  manifestCid: string;
  requester: string;
}
```

The requester must be a valid Stellar Ed25519 public key.

### Options

```typescript
export interface PollContractEventsOptions
  extends VerificationRequestEvent {
  server: Pick<rpc.Server, "getEvents">;
  contractId: string;
  transactionHash: string;
  startLedger: number;
  intervalMs?: number;
  timeoutMs?: number;
  enabled?: boolean;
}
```

| Option | Default | Description |
|---|---|---|
| `server` | Required | Soroban RPC server |
| `contractId` | Required | Contract identifier |
| `transactionHash` | Required | Submitted transaction hash |
| `startLedger` | Required | Initial ledger from which to search |
| `mediaCid` | Required | Expected media CID |
| `manifestCid` | Required | Expected manifest CID |
| `requester` | Required | Expected requester address |
| `intervalMs` | `3000` | Delay between polling attempts |
| `timeoutMs` | `120000` | Maximum waiting duration |
| `enabled` | `true` | Enables or disables polling |

### Returned values

```typescript
{
  event: VerificationRequestEvent | null;
  error: Error | null;
  isLoading: boolean;
}
```

### Usage

```tsx
const {
  event,
  error,
  isLoading,
} = usePollContractEvents({
  server,
  contractId,
  transactionHash,
  startLedger,
  mediaCid,
  manifestCid,
  requester,
  intervalMs: 3000,
  timeoutMs: 120000,
  enabled: true,
});
```

### Polling behavior

The hook:

1. Resets previous event and error state when the request identity changes.
2. Validates the polling configuration.
3. Starts a timeout deadline.
4. Queries contract events using the supplied starting ledger.
5. Uses the returned cursor for subsequent requests.
6. Checks that an event belongs to the expected transaction.
7. Requires the contract call to have completed successfully.
8. Checks for the `VerificationRequestEvent` topic.
9. Decodes the event payload.
10. Compares the media CID, manifest CID, and requester with the submitted values.

The default polling interval is three seconds.

The default timeout is two minutes.

When a matching event is found, polling stops and the decoded event is returned.

If an RPC request or event validation fails, the hook records the error and stops the current polling operation. It does not automatically retry that failure.

## 4. useVerificationStatus

**File:** `frontend/hooks/useVerificationStatus.ts`

This hook monitors the status of a verification request through the existing Oracle status service and TanStack React Query.

### Import

```typescript
import {
  useVerificationStatus,
} from "@/hooks/useVerificationStatus";
```

### Options

```typescript
interface UseVerificationStatusOptions {
  requestId: string;
  intervalMs?: number;
}
```

| Option | Default | Description |
|---|---|---|
| `requestId` | Required | Verification request identifier |
| `intervalMs` | `5000` | Status refetch interval |

### Usage

```tsx
const {
  status,
  isLoading,
  error,
  lastChecked,
} = useVerificationStatus({
  requestId,
  intervalMs: 5000,
});
```

### Returned values

| Property | Description |
|---|---|
| `status` | Current verification status or `Timeout` |
| `isLoading` | Indicates whether the initial query is loading |
| `error` | Query error, if present |
| `lastChecked` | Date of the most recent successful data update |

### Polling behavior

The hook uses TanStack React Query to retrieve verification status.

Its configuration includes:

- A query key based on the verification request ID.
- Three automatic query retries.
- A default refetch interval of five seconds.
- Automatic polling termination after `Verified` or `Rejected`.
- A ten-minute timeout.

The query uses the existing `fetchOracleStatus()` service.

The ten-minute timeout is checked through an interval that runs every second.

When the timeout is reached:

1. The hook updates its timeout state.
2. The returned status becomes `Timeout`.
3. The error notification is displayed.
4. Further periodic refetching is disabled.

React Query manages the retry behavior and retry delays. The hook does not implement its own exponential backoff algorithm.

### Terminal statuses

The hook stops periodic refetching when the Oracle returns either:

- `Verified`
- `Rejected`

A timeout also prevents further periodic refetching.

## 5. useSpvUpdates

**File:** `frontend/hooks/useSpvUpdates.ts`

Unlike the polling hooks, this hook receives updates through Server-Sent Events.

SSE provides a persistent connection through which the server can send status updates to the browser.

### Import

```typescript
import {
  useSpvUpdates,
} from "@/hooks/useSpvUpdates";
```

### Supported statuses

```typescript
export const SPV_STATUSES = [
  "pending",
  "processing",
  "tee_verifying",
  "minting",
  "completed",
  "failed",
] as const;
```

### Usage

```tsx
const {
  update,
  connection,
  error,
} = useSpvUpdates(streamUrl);
```

The caller supplies the authenticated job stream URL.

### Returned values

| Property | Description |
|---|---|
| `update` | Latest validated SPV status update |
| `connection` | Current connection state |
| `error` | Latest connection or parsing error |

### Connection states

| State | Description |
|---|---|
| `idle` | No stream URL was provided |
| `connecting` | Initial connection is being established |
| `connected` | SSE connection is active |
| `reconnecting` | Connection was interrupted |
| `closed` | Connection is closed |

### Reconnection behavior

The browser's native `EventSource` implementation handles reconnection attempts.

The hook does not define a custom exponential backoff schedule.

When the server sends a valid `completed` or `failed` status, the connection is explicitly closed.

Malformed messages are rejected by `parseSpvUpdate()` and recorded as errors.

### Authentication

The existing implementation uses:

```typescript
new EventSource(streamUrl, {
  withCredentials: true,
});
```

Cookie-based authentication is supported without placing bearer tokens inside the URL.

## 6. Polling Intervals and Retry Strategy

The following table summarizes the actual defaults in the existing implementations.

| Hook | Default interval | Timeout | Retry behavior |
|---|---:|---:|---|
| `usePollAttestation` | 4 seconds | 120 seconds | Fixed-interval polling after errors |
| `usePollContractEvents` | 3 seconds | 120 seconds | Stops on polling errors |
| `useVerificationStatus` | 5 seconds | 10 minutes | React Query retries three times |
| `useSpvUpdates` | Event-driven | Not configured by the hook | Native EventSource reconnection |

These values can be changed where the hook exposes configuration options.

### Fixed-interval polling

Fixed-interval polling schedules the next attempt after a configured delay.

This is used by the attestation and contract event hooks.

### React Query retries

The verification status hook delegates request retry behavior to TanStack React Query.

The retry count is configured in the hook.

The refetch interval is separate from the query retry mechanism.

### EventSource reconnection

SSE does not repeatedly issue independent polling requests.

It maintains a connection and relies on the browser's EventSource reconnection behavior when interrupted.

## 7. Cleanup and Component Unmounting

Proper cleanup prevents unnecessary RPC requests, timers, and event subscriptions after a component is removed.

The existing hooks implement cleanup through React's `useEffect` return callback.

### usePollAttestation

On cleanup:

- Sets the cancellation flag.
- Clears the pending polling timeout.

This prevents subsequent scheduled polling operations from continuing after unmount.

### usePollContractEvents

On cleanup:

- Sets the cancellation flag.
- Clears the polling timer.
- Clears the timeout deadline.

Pending asynchronous responses are ignored after cancellation.

### useVerificationStatus

The hook relies on TanStack React Query to manage its query lifecycle.

Its timeout interval is cleared when the effect is cleaned up.

### useSpvUpdates

On cleanup:

```typescript
return () => source.close();
```

The EventSource connection is closed when the component unmounts or its stream URL changes.

## 8. Important Development Considerations

1. Always provide a valid request ID before enabling request-specific polling.
2. Ensure the contract ID and RPC URL point to the intended Stellar network.
3. Avoid creating duplicate polling subscriptions for the same request.
4. Use the returned loading and error states to provide appropriate UI feedback.
5. Do not assume every hook implements automatic exponential backoff.
6. Treat timeout and connection errors separately from successful terminal verification statuses.
7. Allow React effects to clean up their timers and connections.
8. Avoid placing polling logic directly inside rendering code.
9. Use the existing hooks rather than introducing duplicate polling implementations.

## 9. Testing

Relevant tests are maintained under:

```text
frontend/hooks/__tests__/
```

Important test files include:

```text
frontend/hooks/__tests__/usePollAttestation.test.ts
frontend/hooks/__tests__/usePollContractEvents.test.ts
frontend/hooks/__tests__/useVerificationStatus.test.tsx
frontend/hooks/__tests__/verificationUpdates.test.tsx
```

Run the relevant tests using:

```bash
pnpm --filter web exec jest hooks/__tests__/usePollAttestation.test.ts --runInBand
```

```bash
pnpm --filter web exec jest hooks/__tests__/usePollContractEvents.test.ts --runInBand
```

```bash
pnpm --filter web exec jest hooks/__tests__/useVerificationStatus.test.tsx --runInBand
```

```bash
pnpm --filter web exec jest hooks/__tests__/verificationUpdates.test.tsx --runInBand
```

## 10. Related Source Files

| File | Responsibility |
|---|---|
| `frontend/hooks/usePollAttestation.ts` | Attestation event polling |
| `frontend/hooks/usePollContractEvents.ts` | Contract event polling |
| `frontend/hooks/useVerificationStatus.ts` | Oracle status polling |
| `frontend/hooks/useSpvUpdates.ts` | SSE updates |
| `frontend/services/oracleService.ts` | Oracle status retrieval |
| `frontend/utils/parseSorobanEvents.ts` | Soroban event decoding |

## 11. Official References

- [React useEffect](https://react.dev/reference/react/useEffect)
- [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview)
- [MDN EventSource](https://developer.mozilla.org/en-US/docs/Web/API/EventSource)
- [Stellar Developers](https://developers.stellar.org/)
