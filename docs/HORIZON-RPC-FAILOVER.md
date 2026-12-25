
# Horizon RPC Wrapper and Fallbacks

This document explains how StellarProof communicates with Stellar Horizon and Soroban RPC services.

It covers endpoint configuration, the Soroban RPC failover wrapper, endpoint health tracking, retry behavior, timeout configuration, Horizon service behavior, and troubleshooting.

## 1. Overview

StellarProof uses two related but distinct Stellar network communication layers:

1. Horizon API access for Stellar account and transaction data.
2. Soroban RPC access for smart contract and ledger operations.

The main implementation files are:

```text
frontend/services/
├── horizonService.ts
├── rpcWrapper.ts
├── sorobanClient.ts
├── sorobanRpc.ts
└── verificationService.ts
```

These services have different responsibilities.

Horizon access should not be confused with Soroban RPC endpoint failover.

## 2. Horizon Service

The Horizon integration is implemented in:

```text
frontend/services/horizonService.ts
```

The service includes:

```typescript
fetchXlmBalance()
fetchRecentTransactions()
fetchBaseFee()
fetchXlmUsdRate()
fundTestnetAccount()
```

### 2.1 Account Balance

`fetchXlmBalance()` retrieves the native XLM balance for a public key.

It:

- Selects the Horizon endpoint based on the requested network.
- Fetches the Stellar account.
- Returns `0.0000` when the account does not exist.
- Returns the native balance formatted to four decimal places.
- Uses the existing mock-wallet behavior where applicable.

### 2.2 Recent Transactions

`fetchRecentTransactions()` retrieves the five most recent transactions.

It:

- Requests transactions in descending order.
- Extracts the transaction hash.
- Extracts the ledger and creation timestamp.
- Maps transaction success and fee information.
- Returns an empty array for a missing account or failed request.

### 2.3 Network Fees

`fetchBaseFee()` reads Horizon's `/fee_stats` endpoint.

If the request fails or the response contains invalid fee information, it falls back to the protocol minimum base fee defined in the service.

### 2.4 XLM Exchange Rate

`fetchXlmUsdRate()` retrieves the XLM/USD exchange rate from CoinGecko.

It returns `null` if the request fails or a usable exchange rate is unavailable.

### 2.5 Testnet Funding

`fundTestnetAccount()` requests testnet funding through Friendbot.

It returns a boolean indicating whether the request succeeded.

## 3. Horizon Endpoint Selection

The Horizon service selects the endpoint based on the Stellar network.

| Network | Horizon endpoint |
|---|---|
| Mainnet | `https://horizon.stellar.org` |
| Testnet | `https://horizon-testnet.stellar.org` |

The configurable Horizon variable is:

```env
NEXT_PUBLIC_VITE_HORIZON_URL=https://horizon-testnet.stellar.org
```

The existing `verificationService.ts` also initializes its Horizon server using this variable, with a Testnet default.

Important:

The current `horizonService.ts` does not implement the Soroban `FailoverRpcServer` endpoint rotation mechanism.

Its direct fetch operations use their existing error handling and fallback return values.

Do not assume that Horizon requests automatically rotate through the Soroban RPC fallback list.

## 4. Soroban RPC Failover Wrapper

The Soroban RPC failover implementation is:

```text
frontend/services/rpcWrapper.ts
```

Its primary class is:

```typescript
FailoverRpcServer
```

The wrapper provides:

- Multiple endpoint configuration.
- Endpoint rotation.
- RPC health tracking.
- Request timeouts.
- Retry attempts across configured endpoints.
- Connection-state notifications.
- Endpoint-change notifications.

It wraps the Stellar SDK:

```typescript
rpc.Server
```

This allows application code to use the wrapper while retaining the SDK's RPC functionality.

## 5. Default Soroban RPC Endpoints

The wrapper defines endpoint lists for three Stellar networks.

### Testnet

```text
https://soroban-testnet.stellar.org
https://rpc-testnet.stellar.org
https://testnet.sorobanrpc.com
https://soroban-rpc-testnet.stellar.org
```

### Mainnet

```text
https://soroban-rpc.mainnet.stellar.org
https://mainnet.sorobanrpc.com
https://rpc.stellar.org
```

### Futurenet

```text
https://rpc-futurenet.stellar.org
https://soroban-rpc-futurenet.stellar.org
```

These are the default endpoint lists declared in:

```text
frontend/services/rpcWrapper.ts
```

They are not a guarantee that every application client automatically uses all listed endpoints.

## 6. Endpoint Configuration and Fallback Resolution

The wrapper provides:

```typescript
resolveRpcEndpoints()
```

When no custom endpoint list is supplied, it combines:

1. The configured primary RPC endpoint, where available.
2. Comma-separated fallback endpoints.
3. Default endpoints for the selected network.

The fallback environment variable is:

```env
NEXT_PUBLIC_SOROBAN_RPC_FALLBACKS=
```

Example:

```env
NEXT_PUBLIC_SOROBAN_RPC_FALLBACKS=https://rpc-one.example.com,https://rpc-two.example.com
```

The resolver trims whitespace and removes duplicate endpoints while preserving their order in the default-resolution path.

### Explicit Endpoint Configuration

When a custom endpoint list is supplied, the wrapper uses that list instead of automatically combining it with the default list.

There is also an important constructor distinction:

- Passing an endpoint array configures the wrapper with that array.
- Passing an endpoint string configures the wrapper with that explicit endpoint.
- Omitting the endpoint allows the wrapper to resolve the configured and default endpoint list.

In particular, `sorobanClient.ts` constructs `FailoverRpcServer` with its configured RPC URL as an explicit string.

Therefore, that client should not be assumed to automatically use every default fallback endpoint.

When configuring multi-node failover, inspect the actual endpoint list passed to the wrapper.

## 7. Endpoint Rotation

The wrapper uses:

```typescript
rotateEndpoints()
```

to rotate the active endpoint to the end of the list.

Example:

```text
Before:
Primary -> Secondary A -> Secondary B

After:
Secondary A -> Secondary B -> Primary
```

The next attempt uses the new active endpoint.

The rotation helper does not mutate the original input array.

## 8. Endpoint Health Tracking

Each configured endpoint has an associated health record.

The `RpcNodeHealth` interface tracks:

| Property | Description |
|---|---|
| `endpoint` | RPC endpoint URL |
| `isHealthy` | Current health flag |
| `consecutiveFailures` | Consecutive recorded failures |
| `lastFailureTime` | Timestamp of the latest failure |
| `lastSuccessTime` | Timestamp of the latest success |
| `lastError` | Most recent error |
| `responseTimeMs` | Last successful response duration |

The wrapper exposes:

```typescript
getActiveEndpoint()
getAllEndpoints()
getNodeHealth()
getAllNodeHealth()
getConnectionStatus()
```

### Health Updates

A successful RPC operation:

- Resets consecutive failures.
- Marks the endpoint healthy.
- Records the successful response time.
- Updates the connection state.

A failed RPC operation:

- Increments consecutive failures.
- Records the error.
- Records the failure timestamp.
- Marks an endpoint unhealthy after two consecutive failures.

The wrapper also supports listeners for endpoint changes and connection-state changes.

## 9. Retry and Failover Behavior

The main execution function is:

```typescript
executeWithRpcFallback()
```

It:

1. Reads the configured endpoint list.
2. Uses the current active endpoint.
3. Creates an SDK RPC server for that endpoint.
4. Executes the requested operation.
5. Records successful response information.
6. Rotates to another endpoint when an operation throws.
7. Retries until the configured endpoint attempts are exhausted.
8. Throws `AllRpcEndpointsFailedError` if all attempts fail.

The current implementation permits one attempt per configured endpoint in a single execution.

It does not currently implement multiple independent retry attempts per endpoint.

It also rotates on a thrown operation rather than using `isRecoverableRpcError()` to filter the errors before retrying.

The cooldown period is used in endpoint health-state calculations. It should not be interpreted as a separate automatic recovery scheduler.

## 10. Timeout Configuration

The wrapper currently defines:

```typescript
const DEFAULT_COOLDOWN_MS = 30000;
const DEFAULT_TIMEOUT_MS = 15000;
```

The `RpcWrapperOptions` interface supports:

| Option | Default | Purpose |
|---|---:|---|
| `cooldownPeriodMs` | 30,000 ms | Endpoint health cooldown tracking |
| `timeoutMs` | 15,000 ms | Maximum wait per RPC attempt |
| `endpoints` | Network defaults | Configured RPC endpoint list |
| `network` | `testnet` | Network used for default endpoint resolution |

The timeout is applied to each RPC operation using `Promise.race()`.

If the timeout expires, the attempt is treated as failed and the wrapper moves to the next endpoint.

Important implementation detail:

`Promise.race()` limits how long the wrapper waits for an operation, but it does not abort the underlying network request.

Do not interpret the wrapper timeout as an HTTP request cancellation mechanism.

## 11. Error Handling

The wrapper exports:

```typescript
AllRpcEndpointsFailedError
isRecoverableRpcError()
```

### AllRpcEndpointsFailedError

This error is thrown after the configured endpoint attempts are exhausted.

It includes an error map containing the failures recorded for the attempted endpoints.

### Recoverable RPC Error Detection

`isRecoverableRpcError()` identifies common network-related and transient error messages, including:

- Fetch failures.
- Network errors.
- Timeouts.
- Connection refused.
- Connection reset.
- Socket failures.
- HTTP 500 errors.
- HTTP 502 errors.
- HTTP 503 errors.
- HTTP 504 errors.
- HTTP 429 and rate-limit errors.
- Unavailable RPC services.

The helper is available for classification, but the current `executeWithRpcFallback()` implementation does not use it to decide whether to rotate.

## 12. Soroban RPC Methods

The current `FailoverRpcServer` exposes wrapper methods for:

```typescript
getLatestLedger()
getEvents()
getTransaction()
sendTransaction()
simulateTransaction()
getHealth()
getNetwork()
getAccount()
```

Each method delegates its operation through the wrapper's execution and failover mechanism.

The separate same-origin RPC proxy is implemented in:

```text
frontend/services/sorobanRpc.ts
frontend/app/api/rpc/route.ts
```

That proxy uses the server-configured `SOROBAN_RPC_URL`.

It has a separate 15-second upstream timeout and request/response size limits.

It should not be confused with the browser-side `FailoverRpcServer` endpoint rotation mechanism.

## 13. Running RPC Tests

The RPC wrapper tests are located at:

```text
frontend/services/__tests__/rpcWrapper.test.ts
```

The tests cover:

- Endpoint rotation.
- Endpoint resolution.
- Recoverable error classification.
- Endpoint health tracking.
- Successful primary endpoint requests.
- Secondary endpoint fallback.
- Multiple endpoint attempts.
- Exhausted endpoint failures.
- RPC server delegation.
- JSON-RPC request formatting.

The Soroban client tests are located at:

```text
frontend/services/__tests__/sorobanClient.test.ts
```

Run the RPC wrapper test:

```bash
pnpm --filter web exec jest services/__tests__/rpcWrapper.test.ts
```

Run the Soroban client test:

```bash
pnpm --filter web exec jest services/__tests__/sorobanClient.test.ts
```

Run the complete frontend test suite:

```bash
pnpm --filter web run test
```

## 14. Troubleshooting

### RPC endpoint is unavailable

Check:

- The configured RPC URL.
- The selected Stellar network.
- Whether the RPC provider is operational.
- Whether the configured endpoint list contains valid URLs.
- Whether the endpoint is accessible from the application's runtime environment.

### All RPC endpoints fail

Inspect the `AllRpcEndpointsFailedError` error map.

Check each recorded endpoint failure before changing network configuration.

### Requests time out

The browser-side wrapper defaults to 15 seconds per attempt.

The same-origin RPC proxy also uses a 15-second upstream timeout.

Check the relevant implementation because the two timeout settings belong to different request paths.

### Incorrect network configuration

Verify:

```env
NEXT_PUBLIC_STELLAR_NETWORK=testnet
NEXT_PUBLIC_VITE_NETWORK_PASSPHRASE="Test SDF Network ; September 2015"
NEXT_PUBLIC_VITE_SOROBAN_RPC_URL=https://soroban-testnet.stellar.org
NEXT_PUBLIC_VITE_HORIZON_URL=https://horizon-testnet.stellar.org
```

Ensure the contract configuration, network passphrase, Horizon endpoint, and Soroban RPC endpoint refer to the intended network.

### Horizon data requests fail

Inspect:

```text
frontend/services/horizonService.ts
```

Horizon requests use their own fetch and fallback handling.

Do not expect the Soroban RPC endpoint pool to recover Horizon requests automatically.

## 15. Development Guidelines

- Keep Horizon and Soroban RPC responsibilities separate.
- Use the existing endpoint resolver rather than duplicating endpoint lists.
- Preserve the current endpoint ordering unless a deliberate configuration change is required.
- Do not expose private RPC credentials.
- Keep timeout behavior explicit.
- Test both primary and secondary endpoint behavior.
- Test the exhausted-endpoint scenario.
- Avoid depending on live RPC providers in unit tests.
- Preserve the existing SDK request formats.
- Do not claim that an operation succeeded when all RPC attempts failed.

## 16. Related Source Files

| File | Responsibility |
|---|---|
| `services/horizonService.ts` | Horizon account, transaction, fee, and funding operations |
| `services/rpcWrapper.ts` | Soroban RPC endpoint failover |
| `services/sorobanClient.ts` | Contract client initialization |
| `services/sorobanRpc.ts` | Same-origin Soroban RPC client |
| `services/__tests__/rpcWrapper.test.ts` | RPC wrapper tests |
| `services/__tests__/horizonService.test.ts` | Horizon service tests |
| `app/api/rpc/route.ts` | Server-side RPC proxy |
| `.env.example` | Network and endpoint configuration |
