
# Soroban Contract Interaction Layer

This document explains how the StellarProof frontend integrates with Stellar and Soroban smart contracts.

It covers the contract client, RPC communication, verification transaction preparation, wallet signing, governance, registry functionality, and the distinction between implemented blockchain interactions and mock services.

## 1. Overview

StellarProof uses the Stellar SDK to interact with the Stellar network and Soroban smart contracts.

The frontend contract integration is distributed across:

```text
frontend/
├── app/
│   └── api/
│       └── rpc/
│           └── route.ts
├── hooks/
│   ├── useBuildVerificationTx.ts
│   ├── useBuildMintTx.ts
│   └── useSignTransaction.ts
├── services/
│   ├── sorobanClient.ts
│   ├── sorobanRpc.ts
│   ├── rpcWrapper.ts
│   ├── verificationService.ts
│   ├── governanceService.ts
│   ├── registry.ts
│   ├── stakingService.ts
│   └── wallet.ts
└── config/
    └── env.ts
```

The frontend uses the Stellar SDK to construct contract operations, prepare transactions, interact with wallet providers, and communicate with RPC endpoints.

## 2. Contract Configuration

The frontend obtains its network and contract configuration from environment variables.

Relevant configuration includes:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_VITE_SOROBAN_CONTRACT_ID` | Provenance/verification contract configuration |
| `NEXT_PUBLIC_VITE_SOROBAN_RPC_URL` | Configured Soroban RPC endpoint |
| `NEXT_PUBLIC_VITE_NETWORK_PASSPHRASE` | Stellar network passphrase |
| `NEXT_PUBLIC_VITE_HORIZON_URL` | Horizon API endpoint |
| `NEXT_PUBLIC_VITE_GOVERNANCE_CONTRACT_ID` | Governance contract configuration |
| `NEXT_PUBLIC_VITE_REGISTRY_CONTRACT_ID` | Registry contract configuration |
| `SOROBAN_RPC_URL` | Server-side RPC endpoint used by the same-origin proxy |

The public variables are consumed by the frontend configuration and wallet-related services.

`SOROBAN_RPC_URL` is server-side configuration. It should not be exposed through a `NEXT_PUBLIC_` variable.

Use:

```text
frontend/.env.example
```

as the reference when configuring the local environment.

Never commit private keys, wallet secrets, or confidential credentials.

## 3. Soroban Client Initialization

The reusable Soroban contract client is implemented in:

```text
frontend/services/sorobanClient.ts
```

The main factory is:

```typescript
createSorobanClient()
```

It initializes:

- The configured contract ID.
- The network passphrase.
- The RPC endpoint.
- The Stellar SDK `Contract` instance.
- The `FailoverRpcServer` instance.

The factory validates the contract ID and network passphrase before creating the client.

Invalid configuration results in a `SorobanClientConfigError` with a readable error message.

### Shared Client

The service also provides:

```typescript
getSorobanClient()
```

This lazily initializes and caches a shared client.

To discard the cached instance:

```typescript
resetSorobanClient()
```

The reset function is useful when configuration changes or when tests need a fresh client.

## 4. Verification Contract Interaction

The frontend verification transaction builder is implemented in:

```text
frontend/hooks/useBuildVerificationTx.ts
```

The main function is:

```typescript
buildVerificationTx()
```

It constructs a Soroban contract invocation for:

```text
request_verification
```

### 4.1 Required Inputs

The transaction builder receives:

- The Stellar source account.
- The provenance contract ID.
- The network passphrase.
- The deployed contract `Spec`.
- The media CID.
- The optional manifest CID.
- An optional transaction fee.

### 4.2 Contract Argument Mapping

The builder reads the deployed contract specification instead of assuming a fixed argument order.

It supports:

```text
media_cid
mediaCid
manifest_cid
manifestCid
requester
```

The media and manifest CID arguments must have Soroban String types.

When the manifest is optional, the builder supplies an empty string.

If an unsupported argument is present, or the required CID arguments are missing, the builder rejects the transaction construction.

This helps prevent frontend and contract argument mismatches.

### 4.3 Building the Transaction

The builder creates a Stellar transaction containing a contract invocation:

```typescript
new Contract(contractId).call(
  'request_verification',
  ...spec.funcArgsToScVals('request_verification', args)
)
```

The transaction uses the supplied source account, network passphrase, fee, and a 30-second transaction timeout.

## 5. Soroban RPC Proxy

Browser-based verification RPC communication uses the same-origin API route.

Relevant files:

```text
frontend/services/sorobanRpc.ts
frontend/app/api/rpc/route.ts
```

The frontend service provides:

```typescript
createProxiedSorobanRpc()
```

It creates a Stellar SDK RPC server pointing to:

```text
/api/rpc
```

The API route forwards supported JSON-RPC requests to the server-configured `SOROBAN_RPC_URL`.

### Supported RPC Methods

The current proxy allows:

- `getHealth`
- `getNetwork`
- `getLatestLedger`
- `getLedgerEntries`
- `getTransaction`
- `sendTransaction`
- `simulateTransaction`
- `getEvents`
- `getFeeStats`
- `getVersionInfo`
- `getLedgers`

Unsupported methods are rejected.

### Request and Response Limits

The proxy currently enforces:

| Setting | Limit |
|---|---:|
| Request body | 1 MB |
| Response body | 8 MB |
| Upstream timeout | 15 seconds |

It validates JSON-RPC request and response envelopes, prevents redirects, disables caching, and returns sanitized provider errors.

## 6. Preparing Verification Transactions

The verification transaction preparation function is:

```typescript
prepareVerificationTransaction()
```

It uses Soroban transaction simulation to prepare the transaction before wallet signing.

The expected flow is:

```text
Completed Media Upload
          |
          v
Saved Media and Manifest CIDs
          |
          v
Build Verification Transaction
          |
          v
Soroban Transaction Simulation
          |
          v
Prepare Transaction Resources
          |
          v
Freighter Wallet Signing
          |
          v
Signed Transaction XDR
          |
          v
Submission by the Calling Flow
```

The `useBuildVerificationTx()` hook reads the media and manifest CIDs from the verification wizard store and returns a transaction-building callback.

The caller supplies the account, contract ID, network passphrase, and deployed contract specification.

The preparation function returns the prepared transaction.

## 7. Wallet Signing

Wallet signing is implemented in:

```text
frontend/hooks/useSignTransaction.ts
```

The hook provides:

```typescript
useSignTransaction()
```

Its main signing method is:

```typescript
sign(transaction)
```

Before requesting a signature, it verifies:

1. Freighter is connected.
2. A wallet address is available.
3. The selected wallet address matches the transaction source account.
4. The wallet network matches the transaction network passphrase.

It then requests transaction signing through `@stellar/freighter-api`.

The hook exposes:

- `sign`
- `signTransaction`
- `signedXdr`
- `isSigning`
- `error`
- `reset`

A declined signing request is converted into a readable error.

The signing hook returns signed XDR. It should not be confused with transaction submission or confirmation.

## 8. Existing Verification Submission Path

The repository also contains:

```text
frontend/services/verificationService.ts
```

This service exports:

```typescript
submitVerificationRequest()
```

It implements an existing submission path that:

1. Checks whether wallet minting is enabled.
2. Validates the configured contract ID.
3. Loads the Stellar account through Horizon.
4. Constructs a contract invocation.
5. Requests Freighter signing.
6. Submits the signed transaction through Horizon.
7. Processes the returned transaction hash.
8. Normalizes submission failures.

This path currently invokes the contract method:

```text
mint
```

It is distinct from the newer CID-based `request_verification` transaction builder.

Do not assume that both paths use the same contract method or transaction submission mechanism.

## 9. Oracle Interaction

Oracle-related functionality is represented in:

```text
frontend/services/oracleService.ts
frontend/components/spv/
frontend/hooks/usePollAttestation.ts
```

The current `oracleService.ts` exports:

```typescript
fetchOracleStatus()
```

However, this function currently simulates an RPC response using a delay and random verification states.

It is not a live Soroban Oracle contract client.

When extending Oracle functionality, keep the distinction between:

- Oracle-related frontend state.
- Oracle service simulation.
- Actual on-chain Oracle contract invocation.
- Backend or worker-based attestation processing.

Do not treat simulated verification responses as confirmed blockchain results.

## 10. Registry and Governance Interaction

### 10.1 Registry Transparency

The registry transparency service is:

```text
frontend/services/registry.ts
```

It exports:

```typescript
registryService.getRegistry()
```

The current implementation returns mock TEE hashes and mock Oracle provider information.

It does not currently retrieve those records directly from the Registry Soroban contract.

The configured registry contract ID is:

```env
NEXT_PUBLIC_VITE_REGISTRY_CONTRACT_ID=
```

The registry transparency display and actual contract interaction should therefore be treated as separate concerns.

### 10.2 Oracle Staking

The Oracle staking interface is located at:

```text
frontend/app/registry/staking/page.tsx
```

It uses:

```text
frontend/services/stakingService.ts
```

The staking interface supports:

- Loading a wallet's stake position.
- Staking XLM collateral.
- Unstaking collateral.
- Validating stake amounts.
- Displaying transaction errors and success feedback.

The Registry contract configuration is supplied through the registry contract environment variable.

### 10.3 Governance

Governance contract functionality is implemented in:

```text
frontend/services/governanceService.ts
frontend/hooks/useSignVoteTx.ts
frontend/app/governance/
```

The governance service contains contract voting functionality using the Stellar SDK and the same-origin Soroban RPC service.

The governance contract ID is configured through:

```env
NEXT_PUBLIC_VITE_GOVERNANCE_CONTRACT_ID=
```

The voting hook handles wallet connection, signing state, errors, and submission results.

The proposal display service and contract voting service should not be assumed to have identical data sources. The current governance service also contains mock proposal data.

## 11. Error Handling

Contract interactions should handle the following categories of errors:

| Error category | Expected handling |
|---|---|
| Missing contract ID | Report a configuration error |
| Invalid contract ID | Reject client initialization |
| Missing network configuration | Report a configuration error |
| Invalid contract arguments | Reject transaction construction |
| RPC unavailable | Surface a network or RPC failure |
| Wallet disconnected | Request wallet connection |
| Signing rejected | Display a recoverable signing error |
| Transaction submission failure | Display the relevant submission error |
| Confirmation failure | Do not report an unconfirmed transaction as successful |

Avoid exposing confidential RPC configuration or private credentials in user-facing errors.

## 12. Testing Contract Interactions

Relevant tests include:

```text
frontend/services/__tests__/sorobanClient.test.ts
frontend/services/__tests__/rpcWrapper.test.ts
frontend/services/__tests__/verificationService.test.ts
frontend/hooks/__tests__/useBuildVerificationTx.test.ts
frontend/hooks/__tests__/useSignTransaction.test.tsx
frontend/cypress/e2e/verification-flow.cy.ts
```

Use the relevant test suites when modifying contract clients, transaction construction, wallet signing, or RPC communication.

For local validation:

```bash
pnpm --filter web run test
```

For the verification E2E workflow:

```bash
pnpm --filter web run e2e
```

## 13. Important Development Guidelines

- Use the deployed contract specification when mapping contract arguments.
- Do not hardcode private keys or sensitive wallet information.
- Keep server-side RPC credentials outside public frontend variables.
- Use the existing RPC proxy where the application flow is designed to use it.
- Validate contract IDs before constructing clients.
- Keep transaction preparation separate from wallet signing.
- Keep wallet signing separate from transaction submission.
- Distinguish mock data from live on-chain results.
- Preserve the existing contract method names and argument types.
- Add or update tests when contract integration behavior changes.

## 14. Related Source Files

| File | Responsibility |
|---|---|
| `services/sorobanClient.ts` | Soroban client initialization |
| `services/sorobanRpc.ts` | Same-origin RPC client |
| `services/rpcWrapper.ts` | RPC endpoint failover |
| `services/verificationService.ts` | Existing verification submission |
| `services/governanceService.ts` | Governance operations |
| `services/registry.ts` | Registry transparency data |
| `services/stakingService.ts` | Oracle staking operations |
| `hooks/useBuildVerificationTx.ts` | Verification transaction construction |
| `hooks/useSignTransaction.ts` | Freighter transaction signing |
| `app/api/rpc/route.ts` | Server-side Soroban RPC proxy |
| `.env.example` | Frontend environment reference |
