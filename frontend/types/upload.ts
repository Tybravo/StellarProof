/**
 * Typed data models for Bulk Upload Multi-File Selector and Per-File Progress Bar.
 */

export type BulkUploadStatus =
  | "queued"
  | "uploading"
  | "generating"
  | "success"
  | "error"
  | "canceled";

export type UploadMediaKind = "image" | "video";

export interface BulkUploadItem {
  id: string;
  file: File;
  name: string;
  size: number;
  mimeType: string;
  mediaKind: UploadMediaKind;
  previewUrl?: string;
  status: BulkUploadStatus;
  progress: number;
  cid?: string;
  error?: string;
  addedAt: string;
}

export interface RejectedUploadFile {
  id: string;
  name: string;
  size: number;
  reason: string;
}

export interface BulkUploadResult {
  success: boolean;
  cid?: string;
  error?: string;
}
