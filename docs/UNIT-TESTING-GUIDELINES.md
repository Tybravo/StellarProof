
# Frontend Unit Testing Guidelines

This guide describes the unit and component testing practices used in the StellarProof frontend. It covers the existing testing tools, test organization, mocking strategies, coverage expectations, and commands for running tests.

## 1. Testing Overview

The StellarProof frontend uses Jest and React Testing Library for unit and component testing.

| Tool | Purpose |
|---|---|
| Jest | Test runner, assertions, mocks, and test coverage |
| React Testing Library | Testing React components through their rendered behavior |
| jest-dom | Additional DOM assertions |
| user-event | Simulating realistic user interactions |
| jsdom | Browser-like DOM environment for component tests |
| ts-jest | Transforming TypeScript and TSX files for Jest |

The relevant configuration files are:

- `frontend/jest.config.ts`
- `frontend/setupTests.ts`
- `frontend/tsconfig.json`

## 2. Test File Organization

Keep tests close to the functionality they verify.

The frontend currently uses two common naming conventions:

- `__tests__/` directories containing related test files.
- Test files ending in `.test.ts`, `.test.tsx`, `.spec.ts`, or `.spec.tsx`.

Examples:

```text
frontend/
├── app/
│   ├── certificate/
│   │   └── __tests__/
│   │       └── page.test.tsx
│   └── search/
│       └── __tests__/
│           └── search.test.tsx
├── components/
│   ├── auth/
│   │   └── __tests__/
│   │       └── auth.test.tsx
│   └── ui/
│       └── __tests__/
│           └── shared-ui.test.tsx
├── hooks/
│   └── __tests__/
│       └── useWallet.test.tsx
├── services/
│   └── __tests__/
│       └── rpcWrapper.test.ts
├── utils/
│   └── __tests__/
│       └── validation.test.ts
├── jest.config.ts
└── setupTests.ts
```

Use the existing organization when introducing new tests.

## 3. Testing Guidelines

### 3.1 Unit Testing

Unit tests should verify individual functions, utilities, hooks, and services independently.

Prioritize:

- Correct input and output handling.
- Valid and invalid input.
- Empty and missing values.
- Error handling and rejected promises.
- Boundary conditions.
- Network failure behavior.
- Transaction preparation and validation.
- State changes and reset behavior.

For service tests, mock external dependencies instead of relying on live blockchain networks or third-party services.

### 3.2 Component Testing

Use React Testing Library to verify what users can see and do.

Prioritize:

- Initial rendering.
- Loading and empty states.
- Successful user interactions.
- Form validation.
- Error messages.
- Accessible labels and roles.
- Disabled and enabled controls.
- Wallet connection and transaction states.

Prefer queries such as:

```typescript
screen.getByRole()
screen.getByLabelText()
screen.getByText()
screen.findByRole()
```

Use `userEvent` for interactions where realistic browser behavior matters.

Example:

```typescript
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

it('allows a user to submit a form', async () => {
  const user = userEvent.setup();

  render(<ExampleForm />);

  await user.click(screen.getByRole('button', { name: /submit/i }));

  expect(screen.getByText(/submitted successfully/i)).toBeInTheDocument();
});
```

`ExampleForm` represents a component under test; it is not an existing StellarProof component.

### 3.3 Asynchronous Testing

Use asynchronous queries and wait utilities when components or services update after asynchronous operations.

Example:

```typescript
expect(
  await screen.findByText(/verification completed/i)
).toBeInTheDocument();
```

For rejected promises:

```typescript
await expect(serviceCall()).rejects.toThrow(
  'Expected error message'
);
```

Avoid arbitrary delays when the test can wait for an observable state change.

## 4. Mocking Guidelines

Mocks should isolate the unit under test and make tests predictable.

### 4.1 Mock External APIs

Mock:

- `fetch` requests.
- Horizon responses.
- Soroban RPC calls.
- Freighter wallet interactions.
- Backend API responses.
- Third-party services.

Example:

```typescript
global.fetch = jest.fn().mockResolvedValue({
  ok: true,
  status: 200,
  json: async () => ({
    balances: [
      {
        asset_type: 'native',
        balance: '100.0000'
      }
    ]
  })
} as Response);
```

Restore mocks after each test where necessary.

### 4.2 Mock Stellar SDK Dependencies

For tests involving blockchain services, mock the relevant SDK methods rather than making real network requests.

The existing RPC tests demonstrate mocking `rpc.Server` while testing endpoint selection, health tracking, and fallback behavior.

Relevant example:

`frontend/services/__tests__/rpcWrapper.test.ts`

### 4.3 Mock Wallet Interactions

Do not require an installed browser wallet to execute ordinary unit tests.

Mock wallet functions such as:

- `isConnected`
- `getAddress`
- `getNetworkDetails`
- `signTransaction`

Test both successful signing and declined or failed signing requests.

The Cypress support utilities provide a separate Freighter browser stub for E2E tests.

### 4.4 Reset Test State

Prevent test cases from affecting one another.

Use the appropriate Jest cleanup and restoration methods:

```typescript
afterEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
});
```

When modifying environment variables, preserve and restore their original values.

Avoid sharing mutable state between unrelated test cases.

## 5. Jest Configuration

The existing `frontend/jest.config.ts` configures:

- `jsdom` as the default test environment.
- `frontend/setupTests.ts` as the setup file.
- `@/` as the frontend import alias.
- TypeScript and TSX transformation through `ts-jest`.
- Test discovery through `__tests__` directories and `.test` or `.spec` filenames.
- Exclusion of Cypress tests from Jest discovery.

The setup file imports `@testing-library/jest-dom` and provides `TextEncoder` and `TextDecoder` for compatibility with the Stellar SDK.

Tests requiring the Node environment can use:

```typescript
/**
 * @jest-environment node
 */
```

Use this where browser DOM functionality is unnecessary and the test requires Node-specific behavior.

## 6. Running Frontend Tests

Run commands from the repository root.

### Run the complete test suite

```bash
pnpm --filter web run test
```

### Run tests in watch mode

```bash
pnpm --filter web run test:watch
```

### Run tests serially

```bash
pnpm --filter web run test --runInBand
```

### Run a specific test file

```bash
pnpm --filter web exec jest services/__tests__/rpcWrapper.test.ts
```

### Run tests with coverage

```bash
pnpm --filter web exec jest --coverage
```

Jest can generate a coverage report showing:

- Statements.
- Branches.
- Functions.
- Lines.

The generated coverage report is for local inspection. Do not commit generated coverage output unless explicitly required.

## 7. Coverage Goals

The repository does not currently configure mandatory Jest coverage thresholds in `frontend/jest.config.ts`.

The following are recommended contribution targets, not enforced CI requirements.

| Coverage area | Recommended target |
|---|---:|
| New business logic | 80% or higher |
| New service functions | 80% or higher |
| Critical transaction branches | Cover all important success and failure paths |
| Validation utilities | Cover valid and invalid inputs |
| Error handling | Cover expected failure scenarios |
| UI components | Prioritize important user interactions and states |

Coverage percentages should not replace meaningful assertions.

For blockchain-related code, prioritize tests that verify:

- Invalid contract arguments are rejected.
- Invalid transaction data is handled safely.
- Wallet signing failures are surfaced correctly.
- RPC failures are handled predictably.
- Successful transaction responses are processed correctly.

Do not introduce global coverage thresholds without agreement from maintainers.

## 8. Test Naming and Quality

Use descriptive test names that explain the expected behavior.

Recommended:

```typescript
it('returns an empty transaction list when the account has no transactions', async () => {
  // Test implementation
});
```

Avoid:

```typescript
it('works', () => {
  // Test implementation
});
```

Each test should ideally verify one behavior or a closely related set of assertions.

Tests should be:

- Deterministic.
- Independent.
- Readable.
- Repeatable.
- Isolated from external network dependencies.

## 9. Pre-Submission Checks

Before submitting frontend changes, run:

```bash
pnpm install --frozen-lockfile

pnpm --filter web run lint

pnpm --filter web exec tsc --noEmit

pnpm --filter web run test

pnpm --filter web run build
```

These commands validate dependencies, linting, TypeScript, tests, and production compilation.

The existing CI workflow runs frontend linting and the production build. Jest is not currently a configured CI step.

## 10. Contribution Checklist

- [ ] Tests are located in the appropriate frontend directory.
- [ ] Test names describe the expected behavior.
- [ ] External network requests are mocked.
- [ ] Wallet interactions are tested without requiring a real wallet.
- [ ] Success and failure scenarios are covered.
- [ ] Environment variables and mocks are restored.
- [ ] Relevant Jest tests pass.
- [ ] ESLint passes.
- [ ] TypeScript validation passes.
- [ ] Production build succeeds.
- [ ] No unnecessary dependencies or configuration changes are introduced.
