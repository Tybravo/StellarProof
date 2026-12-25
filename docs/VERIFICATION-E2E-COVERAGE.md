
# Verification Pipeline E2E Test Coverage

This document describes the end-to-end testing setup for the StellarProof frontend verification pipeline.

It explains the existing Cypress test coverage, required configuration, execution commands, mocked dependencies, and current testing limitations.

## 1. Overview

The frontend uses Cypress for browser-based end-to-end testing.

The verification workflow E2E suite is located at:

```text
frontend/cypress/e2e/verification-flow.cy.ts
```

The suite exercises the user-facing verification workflow:

```text
Upload Media
     |
     v
Build Manifest
     |
     v
Privacy Selection
     |
     v
Review Submission
     |
     v
Freighter Signing
     |
     v
Transaction Submission
     |
     v
Confirmation or Error
```

The test verifies the workflow through the browser rather than testing individual functions in isolation.

## 2. E2E Configuration

The Cypress configuration is:

```text
frontend/cypress.config.ts
```

The current configuration specifies:

| Setting | Configuration |
|---|---|
| Base URL | `CYPRESS_BASE_URL` |
| Default base URL | `http://localhost:3000` |
| Spec pattern | `cypress/e2e/**/*.cy.ts` |
| Support file | `cypress/support/e2e.ts` |
| Video recording | Disabled |
| Default command timeout | 10,000 ms |

The Freighter test utilities are located at:

```text
frontend/cypress/support/freighter.ts
```

They provide a browser-wallet stand-in for the verification workflow.

## 3. Existing Verification E2E Coverage

The current verification E2E suite covers three primary scenarios.

### 3.1 Successful Verification Submission

The test verifies that a user can:

1. Open the verification page.
2. Upload a test media file.
3. Progress through the manifest step.
4. Progress through the privacy step.
5. Reach the review and submission screen.
6. Confirm the submission.
7. Complete the mocked Freighter signing operation.
8. Submit the transaction successfully.
9. See the verification success message.
10. View the returned transaction hash.
11. Copy the transaction hash.

The test also verifies that the clipboard receives the expected transaction hash.

### 3.2 Failed On-Chain Transaction

The test simulates a transaction submission failure.

It verifies that:

- The transaction submission returns a failure response.
- The user sees an appropriate error message.
- Transaction result codes are surfaced in the error interface.
- The success confirmation is not displayed.
- The user can select the retry action.
- The review information remains available for another attempt.

### 3.3 Declined Wallet Signing

The test simulates the user declining the Freighter signing request.

It verifies that:

- The signing operation returns a rejection.
- The application displays a recoverable signing error.
- No transaction submission occurs.
- The user remains within the verification workflow.

## 4. Mocked External Dependencies

The current E2E test does not require a live wallet extension or live Horizon requests.

### 4.1 Freighter Wallet

The Freighter stand-in is implemented in:

```text
frontend/cypress/support/freighter.ts
```

It simulates the wallet extension messaging protocol and responds to the requests used by the verification flow.

The helper supports:

- Connection status.
- Wallet access.
- Public key retrieval.
- Network details.
- Transaction signing.
- Signing rejection.

The test uses a deterministic Testnet public key.

### 4.2 Horizon Requests

The verification test intercepts relevant browser requests.

It simulates:

- Successful account loading.
- Successful transaction submission.
- Failed transaction submission.

The responses are controlled by the test rather than a live Stellar network.

### 4.3 Transaction Hash

The test uses a deterministic transaction hash so the confirmation and clipboard behavior can be verified reliably.

## 5. Required Environment Configuration

The verification workflow expects a configured Soroban contract ID.

The relevant variable is:

```env
NEXT_PUBLIC_VITE_SOROBAN_CONTRACT_ID=
```

The existing environment example is:

```text
frontend/.env.example
```

Configure an appropriate deployed Testnet contract ID in the frontend environment before starting the application.

The E2E suite also supports an alternative application URL through:

```env
CYPRESS_BASE_URL=http://localhost:3000
```

Do not commit local environment files or secret credentials.

## 6. Running the E2E Tests

Run commands from the repository root.

### Step 1: Install Dependencies

```bash
pnpm install --frozen-lockfile
```

### Step 2: Configure the Frontend

Create the frontend environment file if it does not already exist:

```bash
cp frontend/.env.example frontend/.env.local
```

On Windows PowerShell:

```powershell
Copy-Item frontend/.env.example frontend/.env.local
```

Configure the required contract ID.

### Step 3: Start the Frontend

```bash
pnpm --filter web run dev
```

The application should be available at:

```text
http://localhost:3000
```

Keep the development server running.

### Step 4: Execute Cypress in Headless Mode

Open another terminal at the repository root:

```bash
pnpm --filter web run e2e
```

This executes:

```bash
cypress run
```

Cypress discovers the configured E2E specifications and runs them in headless mode.

### Step 5: Open Cypress Interactively

To open the Cypress interface:

```bash
pnpm --filter web run e2e:open
```

Select the E2E testing option and run:

```text
verification-flow.cy.ts
```

## 7. Running Against Another Application URL

To use a different application URL:

```bash
CYPRESS_BASE_URL=http://localhost:3001 pnpm --filter web run e2e
```

On Windows PowerShell:

```powershell
$env:CYPRESS_BASE_URL="http://localhost:3001"
pnpm --filter web run e2e
```

Ensure the application is already running at the configured address.

## 8. Current Coverage Limitations

The current Cypress suite focuses on the browser-based upload, review, signing, and transaction submission flow.

The following areas are not established as covered by this E2E suite:

- Live Freighter extension integration.
- Live Stellar network transaction submission.
- Live oracle processing.
- End-to-end contract event polling.
- Transaction-status polling UI after submission.
- Full certificate lifecycle verification.
- Cross-browser compatibility.
- Production deployment behavior.

The current test file explicitly notes that the transaction-status polling UI is not mounted in the tested workflow.

These limitations should be considered when interpreting E2E test results.

Unit tests and service-level tests provide additional coverage for functionality that is not exercised through the current browser workflow.

## 9. Debugging Failed E2E Tests

When an E2E test fails:

1. Confirm the frontend development server is running.
2. Confirm `CYPRESS_BASE_URL` points to the correct address.
3. Verify that the required contract ID is configured.
4. Inspect the Cypress command log.
5. Inspect intercepted network requests.
6. Verify that the Freighter stub is installed before wallet interactions.
7. Check whether the application has changed its accessible labels or workflow navigation.
8. Run the failing specification independently.

Run the verification specification directly:

```bash
pnpm --filter web exec cypress run --spec "cypress/e2e/verification-flow.cy.ts"
```

## 10. CI Considerations

The existing GitHub Actions workflow is:

```text
.github/workflows/ci.yml
```

The current frontend CI checks include:

```bash
pnpm --filter web run lint

pnpm --filter web run build
```

Cypress E2E tests are not currently configured as a step in this workflow.

This documentation does not introduce a new CI job or modify the existing workflow.

E2E tests should be executed locally when validating changes to the verification workflow.

## 11. E2E Contribution Checklist

- [ ] New E2E tests follow the existing Cypress structure.
- [ ] External wallet interactions are controlled through test utilities.
- [ ] Network requests are intercepted where appropriate.
- [ ] Success scenarios are covered.
- [ ] Failure scenarios are covered.
- [ ] User-rejection scenarios are covered where relevant.
- [ ] Tests do not depend on unpredictable live network responses.
- [ ] The frontend starts successfully.
- [ ] The relevant Cypress specification passes.
- [ ] Existing Jest tests remain unaffected.
- [ ] ESLint and TypeScript checks pass.
- [ ] Production build succeeds.
