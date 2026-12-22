/**
 * Typed data models for Developer Jobs, Job Statuses, and Job Detail Drawer.
 * Aligns with backend `developer.types.ts` and `verification.types.ts`.
 */

export type JobStatus = "queued" | "processing" | "succeeded" | "failed" | "canceled";

export type BackendVerificationStatus =
  | "pending"
  | "processing"
  | "tee_verifying"
  | "minting"
  | "completed"
  | "failed";

export type AnyJobStatus = JobStatus | BackendVerificationStatus | "running" | "cancelled";

export interface JobTimelineEntry {
  stage: string;
  at: string;
  actor: string;
  txHash?: string;
  message?: string;
}

export interface JobCids {
  media?: string;
  manifest?: string;
  [key: string]: string | undefined;
}

export interface JobSpvState {
  verified?: boolean;
  spvId?: string;
  state?: string;
  providerPublicKeyHex?: string;
  teeAttestationHash?: string;
  teeSignature?: string;
  codeMeasurementHash?: string;
}

export interface DeveloperJobListItem {
  _id: string;
  ownerPublicKey: string;
  contentHash: string;
  status: AnyJobStatus;
  createdAt: string;
  updatedAt: string;
  certificateId?: string;
  errorMessage?: string;
}

export interface DeveloperJobDetail extends DeveloperJobListItem {
  manifestId?: string;
  assetId?: string;
  manifestHash?: string;
  requestId?: string;
  mediaCid?: string;
  manifestCid?: string;
  cids?: JobCids;
  spvState?: JobSpvState;
  timeline?: JobTimelineEntry[];
  teeAttestationHash?: string;
  teeSignature?: string;
  codeMeasurementHash?: string;
  stellarTransactionHash?: string;
  attestationTransactionHash?: string;
  webhookUrl?: string;
  webhookEvents?: string[];
  [key: string]: unknown;
}

export interface ListDeveloperJobsParams {
  page?: number;
  limit?: number;
  status?: BackendVerificationStatus;
  sortBy?: "createdAt" | "status" | "updatedAt";
  sortOrder?: "asc" | "desc";
}

export interface ListDeveloperJobsResponse {
  success: boolean;
  data: DeveloperJobListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
