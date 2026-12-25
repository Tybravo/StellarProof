
# Web2.5 Authentication Flow

## Overview

StellarProof uses a hybrid Web2 and Web3 authentication model.

The Web2 authentication layer manages user accounts, registration, login, and authenticated API access through JSON Web Tokens (JWTs).

The Web3 layer allows authenticated users to connect their Stellar wallets and associate their public wallet addresses with their StellarProof accounts.

The authentication implementation is maintained through the following frontend modules:

| File | Responsibility |
| --- | --- |
| `frontend/app/context/AuthContext.tsx` | Global authentication state and session management |
| `frontend/services/auth.ts` | Authentication API requests |
| `frontend/services/session.ts` | JWT session persistence and expiration |
| `frontend/components/auth/LoginForm.tsx` | User login interface |
| `frontend/components/auth/RegisterForm.tsx` | User registration interface |
| `frontend/components/auth/AuthGuard.tsx` | Protected route access |
| `frontend/context/WalletContext.tsx` | Stellar wallet connection state |
| `frontend/hooks/useWallet.ts` | Reusable wallet connection hook |

## 1. Authentication Architecture

StellarProof separates traditional account authentication from blockchain wallet connectivity.

### Web2 Authentication

The Web2 authentication layer handles:

- User registration.
- Email and password login.
- JWT issuance.
- Session persistence.
- Authentication state restoration.
- Token expiration.
- Logout.
- Authenticated API requests.

### Web3 Wallet Authentication

The Web3 integration handles:

- Freighter wallet detection.
- Wallet connection.
- Stellar public key retrieval.
- Wallet disconnection.
- Linking a Stellar public key to an authenticated account.

Connecting a wallet does not automatically authenticate a user through the Web2 authentication system.

Both systems maintain separate responsibilities.

## 2. User Registration Flow

Registration is handled through:

`frontend/components/auth/RegisterForm.tsx`

The frontend uses React Hook Form and Zod validation.

The registration process follows these steps:

1. The user opens the registration page.
2. The user provides their full name, email address, password, and password confirmation.
3. The frontend validates the submitted information.
4. The frontend calls the authentication context's `register` method.
5. The authentication service sends a registration request to the backend.
6. Following successful registration, the frontend performs login.
7. The backend returns a JWT and authenticated user information.
8. The frontend saves the session.
9. The user is redirected to the dashboard.

### Registration Endpoint

```http
POST /api/v1/auth/register
```

Example request:

```json
{
  "email": "user@example.com",
  "password": "StrongPassword123!"
}
```

The registration endpoint does not currently return an authenticated session directly.

The frontend therefore performs a separate login request after successful registration.

### Registration Implementation

Relevant service:

`frontend/services/auth.ts`

```typescript
authService.register(email, password);
```

The application context coordinates registration and subsequent login.

## 3. User Login Flow

Login is implemented in:

`frontend/components/auth/LoginForm.tsx`

### Login Endpoint

```http
POST /api/v1/auth/login
```

Example request:

```json
{
  "email": "user@example.com",
  "password": "StrongPassword123!"
}
```

Example response:

```json
{
  "data": {
    "token": "<JWT_TOKEN>",
    "user": {
      "id": "user-id",
      "email": "user@example.com",
      "name": "Example User",
      "role": "user"
    }
  }
}
```

The response illustrates the expected authentication response structure.

The actual user fields depend on the backend response.

### Login Sequence

1. The user submits their email and password.
2. `LoginForm` calls the `login` method from `AuthContext`.
3. `AuthContext` invokes `authService.login`.
4. The authentication service sends the credentials to the backend.
5. The backend validates the credentials.
6. The backend returns the JWT and user information.
7. The frontend saves the session.
8. The authentication context updates its user and token state.
9. The user is redirected to `/dashboard`.

### Example Usage

```tsx
import { useAuth } from "@/app/context/AuthContext";

export function AuthenticationExample() {
  const { login, isAuthenticated, user } = useAuth();

  const handleLogin = async () => {
    await login("user@example.com", "StrongPassword123!");
  };

  return (
    <div>
      <button onClick={handleLogin}>
        Sign In
      </button>

      {isAuthenticated && (
        <p>Welcome, {user?.name ?? user?.email}</p>
      )}
    </div>
  );
}
```

This example assumes that the component is rendered beneath `AuthProvider`.

## 4. JWT Handling

JWTs provide authenticated access to protected backend endpoints.

The authentication service receives the JWT from the backend after successful login.

The frontend stores the session through:

`frontend/services/session.ts`

### Session Storage

The session storage key is:

```typescript
export const SESSION_STORAGE_KEY = "stellarproof_auth";
```

The stored session follows this structure:

```typescript
interface StoredSession {
  isAuthenticated: true;
  token: string;
  user: AuthUser;
}
```

The session is persisted using browser local storage.

### Available Session Functions

| Function | Description |
| --- | --- |
| `saveSession(token, user)` | Saves the authenticated session |
| `loadSession()` | Retrieves and validates the stored session |
| `clearSession()` | Removes the stored session |
| `getTokenExpiryMs(token)` | Reads the JWT expiration claim |
| `isTokenExpired(token)` | Checks whether the JWT has expired |

### Session Restoration

When `AuthProvider` mounts, it calls `loadSession()`.

If a valid session exists:

- The stored JWT is restored.
- The authenticated user is restored.
- The authentication state is initialized.
- Protected routes can become accessible.

If the session is invalid or expired, the stored session is cleared.

### Token Expiration

The frontend reads the JWT `exp` claim.

When the token expires, the authentication context automatically calls `logout()`.

The expiration timer is cleared when the token changes or the provider unmounts.

A token without a readable expiration claim is not automatically assigned an expiration timer by the current implementation.

### Sending Authenticated API Requests

Protected API requests should include the JWT in the Authorization header.

```http
Authorization: Bearer <JWT_TOKEN>
```

The authentication service already supports this header when a token is provided.

Example:

```typescript
const response = await fetch("/api/protected-resource", {
  method: "GET",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  }
});
```

The backend must independently validate the token and authorize the requested operation.

The presence of a token in frontend state is not proof of backend authorization.

## 5. Protected Routes

StellarProof provides an `AuthGuard` component.

Location:

`frontend/components/auth/AuthGuard.tsx`

The component prevents unauthenticated users from accessing protected content.

### Example

```tsx
import AuthGuard from "@/components/auth/AuthGuard";

export default function DashboardPage() {
  return (
    <AuthGuard>
      <main>
        <h1>Dashboard</h1>
        <p>Authenticated dashboard content.</p>
      </main>
    </AuthGuard>
  );
}
```

### AuthGuard Behavior

| State | Behavior |
| --- | --- |
| Session initializing | Displays a session-checking message |
| Authenticated | Renders protected content |
| Unauthenticated | Redirects to `/login` |

The guard is a frontend navigation and user-experience mechanism.

It must not replace backend authorization or access-control checks.

## 6. Stellar Wallet Linking

StellarProof supports associating a Stellar public key with an authenticated user account.

Wallet linking is exposed through `AuthContext`.

```typescript
linkWallet(stellarPublicKey: string): Promise<void>
```

The method requires an authenticated session.

### Wallet Linking Endpoint

```http
PUT /api/v1/users/connect-wallet
```

Request body:

```json
{
  "stellarPublicKey": "G..."
}
```

Authorization header:

```http
Authorization: Bearer <JWT_TOKEN>
```

The backend associates the submitted public key with the authenticated user.

### Wallet Linking Sequence

1. The user signs into StellarProof.
2. The user connects Freighter.
3. The frontend retrieves the Stellar public key.
4. The frontend calls `linkWallet(publicKey)`.
5. `AuthContext` verifies that the user has an authenticated session.
6. `authService.connectWallet` sends the authenticated request.
7. The backend processes the wallet association.
8. The frontend updates the user's stored session information.

### Example

```tsx
"use client";

import { useAuth } from "@/app/context/AuthContext";
import { useWallet } from "@/hooks/useWallet";

export function LinkWalletButton() {
  const { linkWallet } = useAuth();

  const {
    connect,
    publicKey,
    isConnected
  } = useWallet();

  const handleLinkWallet = async () => {
    if (!isConnected || !publicKey) {
      await connect();
    }

    // A subsequent render exposes the connected public key.
    // Call linkWallet(publicKey) once the connection is established.
  };

  return (
    <button onClick={handleLinkWallet}>
      Connect Stellar Wallet
    </button>
  );
}
```

For a complete implementation, invoke `linkWallet` after the connection state has updated and a valid public key is available.

### Important Security Considerations

A Stellar public key is not a private key.

The frontend must never request or store a user's:

- Stellar secret key.
- Wallet recovery phrase.
- Private signing credentials.

The wallet should remain responsible for transaction signing.

The backend should also enforce wallet ownership and account-linking rules rather than trusting an arbitrary public key supplied by a client.

## 7. Logout Flow

Logout is handled by:

```typescript
logout(): void
```

The logout method:

1. Clears the authentication token from React state.
2. Clears the authenticated user.
3. Removes the persisted session from local storage.

Example:

```tsx
"use client";

import { useAuth } from "@/app/context/AuthContext";

export function LogoutButton() {
  const { logout } = useAuth();

  return (
    <button onClick={logout}>
      Logout
    </button>
  );
}
```

Wallet disconnection is a separate operation.

Calling `logout()` does not automatically disconnect Freighter.

## 8. Error Handling

The authentication service exposes:

```typescript
AuthApiError
```

The error includes an HTTP status code.

Common authentication error scenarios include:

| Status / Condition | Meaning |
| --- | --- |
| `400` | Invalid request or validation failure |
| `401` | Invalid credentials or unauthorized access |
| `403` | Authenticated user lacks permission |
| `404` | Requested endpoint or resource not found |
| `409` | Account conflict, if returned by the backend |
| `500` | Internal server error |
| `0` | Network connection failure |

These are possible API conditions; actual responses depend on backend behavior.

The login and registration forms display user-facing error messages through the existing toast system.

## 9. Security Considerations

### JWT Storage

The current implementation stores JWTs in browser local storage.

Local storage is accessible to JavaScript running on the same origin. Consequently, an XSS vulnerability could expose the stored token.

Contributors should:

- Avoid injecting untrusted HTML.
- Validate and sanitize untrusted input.
- Maintain appropriate Content Security Policy protections.
- Never log authentication tokens.
- Avoid including JWTs in URLs.
- Use HTTPS in production.
- Keep tokens out of application source code.

A future migration to Secure, HttpOnly, SameSite cookies may provide stronger protection against JavaScript-based token theft, but would require corresponding backend and frontend changes.

### Backend Authorization

The backend must validate JWT signatures, expiration, and authorization permissions.

Frontend authentication state must never be treated as the final security boundary.

### Wallet Security

Only public wallet addresses should be associated with user accounts.

Private keys must remain under the user's control.

## 10. Related Implementation Files

- `frontend/app/context/AuthContext.tsx`
- `frontend/services/auth.ts`
- `frontend/services/session.ts`
- `frontend/components/auth/LoginForm.tsx`
- `frontend/components/auth/RegisterForm.tsx`
- `frontend/components/auth/AuthGuard.tsx`
- `frontend/context/WalletContext.tsx`
- `frontend/hooks/useWallet.ts`
