
# Wizard Store and State Management

## 1. Overview

The StellarProof verification wizard uses Zustand for centralized client-side state management.

The store is implemented in:

`frontend/features/verification/store/wizard.store.ts`

It manages wizard navigation, form data, uploaded content, hashing progress, manifest information, IPFS upload state, verification status, submission results, and certificate minting.

The store uses Zustand's `persist` middleware to preserve its state across browser reloads.

## 2. Store Initialization

The store is exported as:

```typescript
export const useWizardStore = create<WizardState>()(
  persist(
    (set) => ({
      // State and actions
    }),
    {
      name: 'wizard-storage',
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
```

The persistence key is:

`wizard-storage`

No custom storage adapter is configured in the current implementation. Zustand therefore uses its default persistence storage, which is browser localStorage.

The `_hasHydrated` property indicates whether persisted state has been rehydrated.

## 3. Store Structure

The store is organized into the following state groups.

### 3.1 Navigation State

| Property | Type | Description |
|---|---|---|
| `currentStep` | `number` | Current wizard step |
| `setStep` | `(step: number) => void` | Sets the current step |
| `nextStep` | `() => void` | Advances to the next step |
| `prevStep` | `() => void` | Moves to the previous step |

The previous-step action prevents the step index from becoming negative.

The next-step action increments the current step. It does not independently enforce a maximum step.

### 3.2 Form State

The `formData` property stores the wizard's form information.

Its type is `WizardFormData`.

The supported sections are:

- `identity`
- `documents`
- `verification`
- `content`

Each section contains data relevant to its corresponding wizard operation.

The `updateFormData` action updates an individual section while preserving the other existing sections.

### 3.3 Content State

The `content` section uses the `UploadContentData` interface.

Its properties include:

| Property | Type | Description |
|---|---|---|
| `file` | `FileInfo \| null` | Selected file metadata |
| `fileError` | `string \| null` | Optional file error |
| `contentHash` | `string \| null` | SHA-256 media hash |
| `hashProgress` | `number` | Hashing progress |
| `isHashing` | `boolean` | Hash calculation status |
| `manifest` | `ManifestData \| null` | Manifest information |
| `manifestHash` | `string \| null` | Manifest SHA-256 hash |
| `encryptionEnabled` | `boolean` | Encryption preference |
| `spvResult` | `SPVResult \| null` | SPV processing result |
| `mediaCid` | `string \| null` | Uploaded media CID |
| `manifestCid` | `string \| null` | Uploaded manifest CID |
| `isIpfsUploading` | `boolean` | IPFS upload status |
| `ipfsError` | `string \| null` | IPFS upload error |

Some content properties are optional in the TypeScript interface to support existing state and persistence behavior.

### 3.4 Submission State

| Property | Type | Description |
|---|---|---|
| `isSubmitting` | `boolean` | Indicates an active submission |
| `submissionResult` | `SubmissionResult \| null` | Successful submission information |
| `submissionError` | `string \| null` | Submission error |

`SubmissionResult` contains:

- `txHash`
- `requestId`
- Optional `certificateId`
- `timestamp`

### 3.5 Minting State

The store also maintains:

- `applicationStatus`
- `mintedCertificate`
- `mintError`

The application lifecycle is represented by:

`Draft | Minting | Minted`

The verification processing lifecycle is separately represented by:

`Idle | Requested | Processing | Attested | Minted | Failed`

These two status types serve different purposes.

### 3.6 Validation State

The `validation` property is a `Record<number, boolean>`.

It tracks whether individual wizard steps are valid.

The `setStepValid(step, valid)` action updates the validation status for a particular step.

### 3.7 Hydration State

The store exposes:

- `_hasHydrated`
- `setHasHydrated(state)`

The persistence callback marks hydration as complete after the stored state has been rehydrated.

## 4. Available Store Actions

| Action | Responsibility |
|---|---|
| `setVerificationStage` | Updates verification processing stage |
| `setStep` | Sets the active wizard step |
| `nextStep` | Advances the wizard |
| `prevStep` | Moves backward |
| `updateFormData` | Updates a form section |
| `setVerificationCids` | Saves media and manifest CIDs |
| `setUploadFile` | Updates selected file metadata |
| `setContentHash` | Saves the media hash |
| `setHashProgress` | Updates hashing progress |
| `setIsHashing` | Updates hashing status |
| `setManifest` | Saves manifest data and hash |
| `setEncryptionEnabled` | Changes encryption preference |
| `setSPVResult` | Saves SPV results |
| `setMediaCid` | Updates media CID |
| `setManifestCid` | Updates manifest CID |
| `setIpfsUploadState` | Updates upload status and errors |
| `setIsSubmitting` | Updates submission status |
| `setSubmissionResult` | Saves submission result |
| `setSubmissionError` | Saves submission error |
| `startMint` | Starts certificate minting |
| `failMint` | Records minting failure |
| `completeMint` | Records successful minting |
| `setStepValid` | Updates step validation |
| `resetWizard` | Resets wizard state |
| `setHasHydrated` | Updates hydration status |

## 5. Wizard Step Transitions

The verification wizard defines four step indexes:

```typescript
export type WizardStep = 0 | 1 | 2 | 3;
```

The step-related actions are:

```typescript
setStep(step);
nextStep();
prevStep();
```

The navigation actions update `currentStep`.

The wizard navigation component uses step validation to determine whether the user can proceed.

The navigation component is located at:

`frontend/features/verification/components/WizardNavigation.tsx`

The current store does not automatically enforce step validation inside `nextStep()`. Navigation restrictions are handled by the wizard UI.

## 6. State Persistence

Zustand's `persist` middleware stores the wizard state under:

`wizard-storage`

This allows supported state to survive browser reloads.

The store does not configure a custom persistence serializer, storage adapter, or explicit partialization strategy.

The hydration callback updates `_hasHydrated` after rehydration.

### Important File Preview Consideration

The selected file is represented by `FileInfo` metadata rather than the original browser `File` object.

An image preview can use a browser-generated object URL.

Object URLs are browser-session resources and should not be assumed to remain valid after a page reload.

## 7. Reset and Minting Behavior

### Manual Reset

Calling:

```typescript
useWizardStore.getState().resetWizard();
```

resets:

- Current step to `0`
- Form data
- Validation state
- Submission state
- Verification stage to `Idle`
- Application status to `Draft`
- Minted certificate
- Minting error

### Successful Mint

Calling:

```typescript
useWizardStore.getState().completeMint(certificate);
```

clears the wizard's transient form and submission state while retaining the successful certificate information.

The application status becomes `Minted`.

### Failed Mint

Calling:

```typescript
useWizardStore.getState().failMint(error);
```

returns the application status to `Draft`, records the error, and preserves wizard data so the user can retry.

## 8. Usage Example

```typescript
import { useWizardStore } from
  '@/features/verification/store/wizard.store';

function WizardExample() {
  const currentStep = useWizardStore(
    (state) => state.currentStep
  );

  const nextStep = useWizardStore(
    (state) => state.nextStep
  );

  return (
    <div>
      <p>Current step: {currentStep}</p>

      <button onClick={nextStep}>
        Continue
      </button>
    </div>
  );
}
```

For non-React code, the store also exposes Zustand's `getState()` API.

## 9. Related Source Files

- `features/verification/store/wizard.store.ts`
- `features/verification/types/wizard.types.ts`
- `features/verification/components/WizardNavigation.tsx`
- `features/verification/components/steps/UploadMedia.tsx`
- `features/verification/components/steps/UploadManifest.tsx`
- `features/verification/__tests__/wizard.store.test.ts`

## 10. Maintenance Notes

When modifying wizard state:

1. Update the relevant TypeScript interfaces.
2. Update the store's initial/default state when introducing new content properties.
3. Preserve existing state when updating individual form sections.
4. Keep persistence behavior compatible with existing browser data.
5. Ensure reset and minting actions handle new state correctly.
6. Update the associated Zustand tests.

Avoid introducing a second wizard store when the existing store can support the required functionality.
