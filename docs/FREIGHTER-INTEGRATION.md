
# Freighter Wallet Integration

## Overview

StellarProof integrates with Freighter to allow users to connect Stellar wallets and authorize blockchain transactions through their browser.

Freighter is a non-custodial Stellar wallet.

The frontend communicates with Freighter through the official:

```text
@stellar/freighter-api
```

The package is already declared in:

`frontend/package.json`

The current dependency is:

```json
"@stellar/freighter-api": "^6.0.1"
```

The integration is organized around the following files:

| File | Responsibility |
| --- | --- |
| `frontend/services/wallet.ts` | Freighter API integration |
| `frontend/context/WalletContext.tsx` | Shared wallet connection state |
| `frontend/hooks/useWallet.ts` | Reusable wallet hook |
| `frontend/hooks/useSignTransaction.ts` | Transaction signing |
| `frontend/components/wallet/ConnectWalletButton.tsx` | Wallet connection and installation CTA |
| `frontend/components/auth/WalletGuard.tsx` | Wallet-gated interface |

## 1. Installing Freighter

Freighter is a browser wallet extension for the Stellar network.

Users can install it through:

https://www.freighter.app/

Supported browsers depend on the available Freighter extension release.

### Installation Steps

1. Open the official Freighter website.
2. Select the appropriate browser installation option.
3. Install the extension.
4. Create a wallet or import an existing wallet.
5. Complete the wallet setup.
6. Open StellarProof.
7. Select the Connect Wallet option.
8. Approve the connection request in Freighter.

StellarProof does not create or manage the user's Freighter recovery phrase.

## 2. Freighter Detection

Wallet detection is implemented in:

`frontend/services/wallet.ts`

The frontend exposes:

```typescript
walletService.isInstalled()
```

The method dynamically imports the Freighter API and checks its connection availability.

### Implementation

```typescript
const installed = await walletService.isInstalled();

if (!installed) {
  console.log("Freighter is not installed.");
}
```

The service returns a boolean.

| Return value | Meaning |
| --- | --- |
| `true` | Freighter reports that it is connected and available |
| `false` | Freighter is unavailable, disconnected during detection, or detection failed |

The frontend uses this result to determine whether it should display a wallet connection option or an installation prompt.

### Important Distinction

The detection method uses Freighter's `isConnected()` API.

This is an extension availability check, not proof that a Stellar account has already been authorized for the application.

The actual account address is obtained through the wallet access flow.

## 3. Requesting Wallet Access

The wallet service exposes:

```typescript
walletService.requestAccess()
```

This calls the official Freighter API:

```typescript
requestAccess()
```

The user must approve the access request.

### Example

```typescript
import {
  walletService
} from "@/services/wallet";

async function connectFreighter() {
  const result = await walletService.requestAccess();

  if (result.error) {
    throw new Error(result.error);
  }

  return result.address;
}
```

### Connection Result

The wallet service uses the following result type:

```typescript
export type WalletConnectionResult =
  | {
      address: string;
      error?: undefined;
    }
  | {
      address?: undefined;
      error: string;
    };
```

A successful connection returns a Stellar public address.

A failed connection returns an error message.

## 4. Retrieving the Stellar Public Key

The frontend exposes:

```typescript
walletService.getAddress()
```

The method calls Freighter's `getAddress()` API.

Example:

```typescript
const publicKey = await walletService.getAddress();

if (!publicKey) {
  throw new Error("Unable to retrieve the wallet address.");
}

console.log(publicKey);
```

The returned address is a public Stellar account identifier.

It is not a private key or wallet recovery phrase.

The frontend can use this address to associate a Stellar account with the authenticated StellarProof user.

## 5. Network Detection

Freighter supports selecting different Stellar networks.

The wallet service exposes:

```typescript
walletService.getNetworkDetails()
```

The returned interface is:

```typescript
export interface NetworkDetails {
  network: StellarNetworkId;
  networkPassphrase: string;
}
```

The network identifier is:

```typescript
export type StellarNetworkId =
  | "mainnet"
  | "testnet"
  | "futurenet"
  | "unknown";
```

The service maps recognized network passphrases to their corresponding network identifiers.

### Supported Network Passphrases

| Network | Passphrase |
| --- | --- |
| Mainnet | `Public Global Stellar Network ; September 2015` |
| Testnet | `Test SDF Network ; September 2015` |
| Futurenet | `Test SDF Future Network ; October 2022` |

### Example

```typescript
const network = await walletService.getNetworkDetails();

if (!network) {
  throw new Error("Unable to determine wallet network.");
}

console.log(network.network);
console.log(network.networkPassphrase);
```

The application should ensure that the wallet network matches the network used to construct a transaction.

A network mismatch must be resolved before signing.

## 6. Shared Wallet Context

The frontend maintains a shared wallet state through:

`frontend/context/WalletContext.tsx`

The provider is:

```tsx
<WalletProvider>
  {children}
</WalletProvider>
```

The wallet provider is already included in the application's root provider hierarchy.

### Wallet Context State

The context exposes:

```typescript
interface WalletState {
  publicKey: string | null;
  isConnected: boolean;
  isFreighterInstalled: boolean | null;
  isConnecting: boolean;
  connectError: string | null;
  networkDetails: NetworkDetails | null;

  connect: () => Promise<void>;
  disconnect: () => void;
  signTx: (xdr: string) => Promise<string>;
  clearError: () => void;
  refreshNetwork: () => Promise<void>;
}
```

### Connection Lifecycle

The context handles:

1. Initial Freighter detection.
2. Wallet connection requests.
3. Public key retrieval.
4. Connection state updates.
5. Wallet session restoration.
6. Network information retrieval.
7. Wallet disconnection.
8. Connection error handling.

The wallet connection state is shared between components using the same provider.

## 7. Transaction Signing

Transaction signing is implemented separately from basic wallet connection.

Location:

`frontend/hooks/useSignTransaction.ts`

The hook uses the official Freighter signing API:

```typescript
signTransaction
```

It also uses Stellar SDK transaction objects.

### Available Signing API

The hook exposes:

```typescript
export interface UseSignTransactionResult {
  sign: (transaction: Transaction) => Promise<string>;

  signTransaction: (
    transaction: Transaction,
    address: string
  ) => Promise<string | null>;

  signedXdr: string | null;
  isSigning: boolean;
  error: string | null;

  reset: () => void;
}
```

### Example

```tsx
"use client";

import { useSignTransaction } from "@/hooks/useSignTransaction";

export function TransactionSigningExample() {
  const {
    sign,
    isSigning,
    error
  } = useSignTransaction();

  const handleSign = async () => {
    // Supply a prepared Stellar SDK Transaction.
    // The transaction must be constructed for the intended network.

    try {
      // const signedXdr = await sign(transaction);
      // Submit the signed XDR through the appropriate service.
    } catch (err) {
      console.error("Transaction signing failed:", err);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleSign}
        disabled={isSigning}
      >
        {isSigning ? "Signing..." : "Sign Transaction"}
      </button>

      {error && (
        <p role="alert">{error}</p>
      )}
    </div>
  );
}
```

The example demonstrates the hook interface. The actual transaction must be supplied by the calling component.

### Signing Validation

The primary `sign` method performs several checks before requesting a signature:

1. Prevents concurrent signing requests.
2. Checks whether Freighter is connected.
3. Retrieves the currently selected wallet address.
4. Verifies that the wallet address matches the transaction source.
5. Retrieves the selected wallet network.
6. Verifies the transaction network passphrase.
7. Requests transaction signing from Freighter.
8. Returns the signed transaction XDR.

The user must approve the signing request.

The frontend must never interpret a signing request as successful before a signed transaction is returned.

### Important Implementation Note

`WalletContext.signTx` currently contains a placeholder implementation.

It returns an empty string and should not be used as a production transaction-signing method.

Use the implemented `useSignTransaction` hook for the documented signing flow.

## 8. Handling Wallet Errors

The signing hook normalizes common wallet errors.

### Common Error Scenarios

| Scenario | Expected handling |
| --- | --- |
| Freighter not installed | Display the installation prompt |
| Wallet disconnected | Ask the user to connect |
| User rejects connection | Display an appropriate connection error |
| User rejects signing | Allow the user to try again |
| Wrong wallet account | Ask the user to select the transaction source account |
| Network mismatch | Ask the user to select the correct Stellar network |
| Signing request already active | Prevent duplicate signing requests |
| No signed XDR returned | Report signing failure |
| Wallet API unavailable | Display an understandable error |

### Signing Cancellation

The signing hook recognizes common rejection indicators, including relevant Freighter error codes and cancellation messages.

The user-facing error may be:

```text
Freighter signing was declined. You can try again.
```

A declined transaction must never be treated as submitted or confirmed.

### Resetting Signing State

The signing hook provides:

```typescript
reset()
```

Example:

```typescript
const {
  reset,
  error,
  signedXdr
} = useSignTransaction();

function clearSigningState() {
  reset();
}
```

This clears the stored signing result and error state.

## 9. Disconnecting Freighter

The wallet context exposes:

```typescript
disconnect()
```

Example:

```tsx
"use client";

import { useWallet } from "@/hooks/useWallet";

export function DisconnectWalletButton() {
  const { disconnect } = useWallet();

  return (
    <button
      type="button"
      onClick={disconnect}
    >
      Disconnect Wallet
    </button>
  );
}
```

Disconnection clears the frontend wallet connection state and its associated local connection markers.

It does not delete the user's Freighter wallet or remove their Stellar assets.

It is also separate from logging out of the Web2 authentication session.

## 10. Installation Prompt

The wallet integration provides an installation URL:

```typescript
https://www.freighter.app/
```

The frontend can use this URL to direct users to install Freighter when it is unavailable.

The existing wallet connection button is located at:

`frontend/components/wallet/ConnectWalletButton.tsx`

A missing wallet should be handled gracefully rather than causing the application to crash.

## 11. Security Best Practices

Contributors should follow these rules:

- Never request the user's secret key.
- Never request or store recovery phrases.
- Never sign transactions without explicit user approval.
- Verify transaction source accounts.
- Verify network passphrases.
- Handle rejected signing requests.
- Do not submit unsigned or incomplete transactions.
- Do not expose private signing material to application code.
- Keep transaction submission separate from wallet signing.
- Verify transaction results through the appropriate Stellar service.

## 12. Related Implementation Files

- `frontend/services/wallet.ts`
- `frontend/context/WalletContext.tsx`
- `frontend/hooks/useWallet.ts`
- `frontend/hooks/useSignTransaction.ts`
- `frontend/components/wallet/ConnectWalletButton.tsx`
- `frontend/components/auth/WalletGuard.tsx`
- `frontend/package.json`
