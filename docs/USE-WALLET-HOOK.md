
# useWallet Hook Documentation

## Overview

StellarProof provides a reusable React hook called `useWallet` for accessing and managing Freighter wallet connection state.

The hook provides a convenient interface for frontend components that need to:

- Detect Freighter availability.
- Connect to a Stellar wallet.
- Disconnect a wallet.
- Retrieve the connected public key.
- Read wallet network information.
- Access connection and error states.
- Refresh network information.

The hook is implemented in:

```text
frontend/hooks/useWallet.ts
```

It wraps the shared wallet context:

```text
frontend/context/WalletContext.tsx
```

The underlying wallet integration is implemented in:

```text
frontend/services/wallet.ts
```

## 1. Importing the Hook

Import `useWallet` from the frontend hooks directory.

```typescript
import { useWallet } from "@/hooks/useWallet";
```

The hook must be used inside a React component rendered beneath `WalletProvider`.

The provider is already configured in the application's root layout.

Using the hook outside the provider throws an error.

## 2. API Overview

The hook returns the wallet context state together with additional derived properties.

### Return Values

| Property | Type | Description |
| --- | --- | --- |
| `publicKey` | `string \| null` | Connected Stellar public key |
| `isConnected` | `boolean` | Indicates whether a wallet is connected |
| `isFreighterInstalled` | `boolean \| null` | Freighter detection result; null means detection is pending |
| `isConnecting` | `boolean` | Indicates whether a connection request is running |
| `connectError` | `string \| null` | Connection error message |
| `networkDetails` | `NetworkDetails \| null` | Current wallet network information |
| `status` | `WalletStatus` | Derived wallet connection status |
| `isChecking` | `boolean` | Indicates whether wallet detection is pending |
| `isInstalled` | `boolean` | Indicates whether Freighter is available |
| `installUrl` | `string` | Freighter installation URL |
| `connect` | `() => Promise<void>` | Initiates wallet connection |
| `disconnect` | `() => void` | Clears the frontend wallet connection |
| `signTx` | `(xdr: string) => Promise<string>` | Context signing placeholder |
| `clearError` | `() => void` | Clears the connection error |
| `refreshNetwork` | `() => Promise<void>` | Refreshes wallet network information |

### Important Signing Limitation

The `signTx` property is exposed by the current wallet context, but its implementation currently returns an empty string.

It is not a functioning production signing method.

For transaction signing, use:

```typescript
import {
  useSignTransaction
} from "@/hooks/useSignTransaction";
```

See the Freighter integration documentation for details.

## 3. WalletStatus Type

The hook exposes a derived status.

Its TypeScript definition is:

```typescript
export type WalletStatus =
  | "checking"
  | "not-installed"
  | "disconnected"
  | "connecting"
  | "connected";
```

### Status Descriptions

| Status | Description |
| --- | --- |
| `checking` | The application is detecting Freighter |
| `not-installed` | Freighter is unavailable |
| `disconnected` | Freighter is available but no wallet is connected |
| `connecting` | A wallet connection request is in progress |
| `connected` | A wallet is connected and a public key is available |

### Status Derivation

The hook derives the status from the shared wallet context.

The evaluation order is:

1. If a wallet is connected and a public key exists, return `connected`.
2. If a connection request is running, return `connecting`.
3. If Freighter detection has not completed, return `checking`.
4. If Freighter is unavailable, return `not-installed`.
5. Otherwise, return `disconnected`.

This allows components to render appropriate UI without independently implementing wallet detection logic.

## 4. Connecting a Wallet

The `connect` method requests access to Freighter.

### Example

```tsx
"use client";

import { useWallet } from "@/hooks/useWallet";

export function ConnectWallet() {
  const {
    connect,
    isConnecting,
    publicKey,
    isConnected,
    connectError
  } = useWallet();

  const handleConnect = async () => {
    try {
      await connect();
    } catch (error) {
      console.error("Wallet connection failed:", error);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleConnect}
        disabled={isConnecting}
      >
        {isConnecting ? "Connecting..." : "Connect Wallet"}
      </button>

      {isConnected && publicKey && (
        <p>Connected: {publicKey}</p>
      )}

      {connectError && (
        <p role="alert">{connectError}</p>
      )}
    </div>
  );
}
```

The connection method:

1. Clears previous connection errors.
2. Sets the connecting state.
3. Checks Freighter availability.
4. Requests wallet access.
5. Retrieves the wallet address.
6. Updates the shared connection state.
7. Retrieves wallet network information.
8. Resets the connecting state.

The method handles connection failures through `connectError`.

## 5. Checking Wallet Availability

The hook exposes two useful properties:

```typescript
isFreighterInstalled
isInstalled
```

Their differences are:

| Property | Behavior |
| --- | --- |
| `isFreighterInstalled` | Can be `true`, `false`, or `null` |
| `isInstalled` | Boolean indicating whether Freighter is available |

Use `isFreighterInstalled` when the component needs to distinguish between pending detection and an unavailable wallet.

Use `isInstalled` when only a boolean result is required.

### Example

```tsx
"use client";

import { useWallet } from "@/hooks/useWallet";

export function WalletAvailability() {
  const {
    isChecking,
    isInstalled,
    installUrl
  } = useWallet();

  if (isChecking) {
    return <p>Checking wallet availability...</p>;
  }

  if (!isInstalled) {
    return (
      <a
        href={installUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        Install Freighter
      </a>
    );
  }

  return <p>Freighter is available.</p>;
}
```

## 6. Using the Derived Status

The `status` property is useful when building wallet-dependent interfaces.

### Example

```tsx
"use client";

import { useWallet } from "@/hooks/useWallet";

export function WalletStatusDisplay() {
  const { status } = useWallet();

  switch (status) {
    case "checking":
      return <p>Checking wallet...</p>;

    case "not-installed":
      return <p>Freighter is not installed.</p>;

    case "disconnected":
      return <p>Connect your wallet to continue.</p>;

    case "connecting":
      return <p>Connecting wallet...</p>;

    case "connected":
      return <p>Wallet connected successfully.</p>;

    default:
      return null;
  }
}
```

The status is derived from the shared context and updates when the underlying wallet state changes.

## 7. Disconnecting a Wallet

Use the `disconnect` method to clear the current frontend wallet connection.

### Example

```tsx
"use client";

import { useWallet } from "@/hooks/useWallet";

export function DisconnectWallet() {
  const {
    disconnect,
    isConnected
  } = useWallet();

  if (!isConnected) {
    return null;
  }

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

Disconnecting:

- Clears the public key from the wallet context.
- Updates the connected state.
- Clears the connection error.
- Clears cached network details.
- Removes the frontend wallet connection markers from local storage.

It does not delete the user's Freighter account.

It also does not automatically log the user out of StellarProof.

## 8. Reading Network Information

The hook exposes:

```typescript
networkDetails
```

The returned value has the following structure:

```typescript
export interface NetworkDetails {
  network:
    | "mainnet"
    | "testnet"
    | "futurenet"
    | "unknown";

  networkPassphrase: string;
}
```

### Example

```tsx
"use client";

import { useWallet } from "@/hooks/useWallet";

export function WalletNetwork() {
  const {
    networkDetails,
    refreshNetwork
  } = useWallet();

  return (
    <div>
      <p>
        Network: {networkDetails?.network ?? "Unavailable"}
      </p>

      <button
        type="button"
        onClick={refreshNetwork}
      >
        Refresh Network
      </button>
    </div>
  );
}
```

The wallet context periodically refreshes network information while connected.

The `refreshNetwork` method can also be called manually.

## 9. Handling Connection Errors

The hook exposes:

```typescript
connectError
clearError
```

`connectError` contains the most recent connection error, or `null` when there is no active error.

`clearError()` removes the stored connection error.

### Example

```tsx
"use client";

import { useWallet } from "@/hooks/useWallet";

export function WalletErrorDisplay() {
  const {
    connectError,
    clearError
  } = useWallet();

  if (!connectError) {
    return null;
  }

  return (
    <div role="alert">
      <p>{connectError}</p>

      <button
        type="button"
        onClick={clearError}
      >
        Dismiss
      </button>
    </div>
  );
}
```

Errors should be displayed in a user-friendly format.

Do not expose sensitive application information or wallet credentials in error messages.

## 10. Linking the Connected Wallet to an Authenticated User

The wallet hook manages wallet connection state.

It does not independently associate the connected address with the authenticated StellarProof account.

Wallet linking is handled by `AuthContext`.

### Example

```tsx
"use client";

import { useAuth } from "@/app/context/AuthContext";
import { useWallet } from "@/hooks/useWallet";

export function LinkConnectedWallet() {
  const {
    connect,
    publicKey,
    isConnected
  } = useWallet();

  const {
    linkWallet
  } = useAuth();

  const handleLink = async () => {
    try {
      if (!isConnected) {
        await connect();
        return;
      }

      if (!publicKey) {
        throw new Error("Wallet address is unavailable.");
      }

      await linkWallet(publicKey);
    } catch (error) {
      console.error("Unable to link wallet:", error);
    }
  };

  return (
    <button
      type="button"
      onClick={handleLink}
    >
      Link Stellar Wallet
    </button>
  );
}
```

After connecting, the user can initiate the linking operation.

The linking request requires an authenticated Web2 session.

## 11. Transaction Signing

The `useWallet` hook provides wallet connection state, not a complete transaction-signing implementation.

Use the dedicated hook:

```typescript
import {
  useSignTransaction
} from "@/hooks/useSignTransaction";
```

This hook handles:

- Transaction signing requests.
- Account validation.
- Network validation.
- Signing progress.
- Signed transaction XDR.
- Signing errors.
- Resetting signing state.

Refer to:

`frontend/docs/FREIGHTER-INTEGRATION.md`

for the complete Freighter signing workflow.

## 12. Hook Usage Requirements

Contributors should observe the following rules:

1. Call `useWallet` only inside React function components or other custom hooks.
2. Ensure the component is rendered beneath `WalletProvider`.
3. Do not call the hook conditionally.
4. Use `status` for connection-dependent rendering.
5. Use `connectError` for connection feedback.
6. Use `clearError` when dismissing an error.
7. Use `disconnect` to clear frontend wallet state.
8. Use `refreshNetwork` when updated network information is required.
9. Do not assume that wallet connectivity means the user is authenticated.
10. Use `useSignTransaction` for actual transaction signing.

## 13. Related Implementation Files

- `frontend/hooks/useWallet.ts`
- `frontend/context/WalletContext.tsx`
- `frontend/services/wallet.ts`
- `frontend/hooks/useSignTransaction.ts`
- `frontend/components/wallet/ConnectWalletButton.tsx`
- `frontend/components/auth/WalletGuard.tsx`
- `frontend/app/context/AuthContext.tsx`
- `frontend/services/auth.ts`
