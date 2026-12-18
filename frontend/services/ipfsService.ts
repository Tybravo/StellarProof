// frontend/services/ipfsService.ts

const PINATA_JWT = process.env.NEXT_PUBLIC_PINATA_JWT || '';
const PINATA_PIN_URL = 'https://api.pinata.cloud/pinning/pinFileToIPFS';

export interface IpfsUploadResponse {
  success: boolean;
  cid?: string;
  error?: string;
  /** Set to 'TIMEOUT' when the upload was aborted for taking too long. */
  errorCode?: 'TIMEOUT';
}

/** Minimum upload timeout; extended for large files (see getUploadTimeoutMs). */
export const IPFS_BASE_TIMEOUT_MS = 60_000;
const IPFS_MAX_TIMEOUT_MS = 10 * 60_000;
/** Conservative ~250 KB/s uplink assumed when sizing the timeout. */
const IPFS_ASSUMED_BYTES_PER_MS = 250;

export const IPFS_TIMEOUT_MESSAGE =
  'The upload took too long and was cancelled. Large files can time out on slow connections. Please check your connection and try again, or use a smaller file.';

/** Timeout scales with payload size so large media is not cut off prematurely. */
export const getUploadTimeoutMs = (sizeBytes: number): number =>
  Math.min(
    IPFS_MAX_TIMEOUT_MS,
    Math.max(IPFS_BASE_TIMEOUT_MS, Math.ceil(sizeBytes / IPFS_ASSUMED_BYTES_PER_MS)),
  );

const isAbortError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'name' in error &&
  ((error as { name: unknown }).name === 'AbortError' ||
    (error as { name: unknown }).name === 'TimeoutError');

/**
 * Pins a prepared FormData to Pinata with a size-aware timeout. Never throws:
 * a timeout is reported as a user-friendly error with errorCode 'TIMEOUT' so
 * the UI can show a toast instead of crashing.
 */
async function pinFormData(
  formData: FormData,
  sizeBytes: number,
  logLabel: string,
): Promise<IpfsUploadResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), getUploadTimeoutMs(sizeBytes));

  try {
    const response = await fetch(PINATA_PIN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${PINATA_JWT}`,
      },
      body: formData,
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.details || `HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    return {
      success: true,
      cid: data.IpfsHash, // Pinata natively returns the CID in the IpfsHash field
    };
  } catch (error) {
    console.error(`Error uploading ${logLabel} to IPFS:`, error);

    if (isAbortError(error)) {
      return { success: false, error: IPFS_TIMEOUT_MESSAGE, errorCode: 'TIMEOUT' };
    }

    const errorMessage = error instanceof Error
      ? error.message
      : 'An unexpected error occurred during IPFS upload';

    return {
      success: false,
      error: errorMessage,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Uploads a media file to IPFS via Pinata.
 *
 * @param file - The File object to upload.
 * @returns A promise that resolves to the upload response containing the CID.
 */
export const uploadFileToIPFS = async (file: File): Promise<IpfsUploadResponse> => {
  if (!PINATA_JWT) {
    console.error('IPFS upload failed: Pinata JWT is missing from environment variables.');
    return { success: false, error: 'Storage configuration error.' };
  }

  const formData = new FormData();
  formData.append('file', file);

  // Optional: Attach human-readable metadata for the Pinata dashboard
  formData.append('pinataMetadata', JSON.stringify({ name: file.name }));

  // Ensure we get a modern CIDv1 back
  formData.append('pinataOptions', JSON.stringify({ cidVersion: 1 }));

  return pinFormData(formData, file.size, 'media');
};

/**
 * Uploads a Manifest JSON object to IPFS via Pinata.
 *
 * @param manifest - The generated manifest object.
 * @param filename - Optional filename for the Pinata dashboard.
 * @returns A promise that resolves to the upload response containing the CID.
 */
export const uploadManifestToIPFS = async (
  manifest: Record<string, unknown>,
  filename: string = 'manifest.json'
): Promise<IpfsUploadResponse> => {
  if (!PINATA_JWT) {
    console.error('IPFS upload failed: Pinata JWT is missing from environment variables.');
    return { success: false, error: 'Storage configuration error.' };
  }

  const blob = new Blob([JSON.stringify(manifest, null, 2)], {
    type: 'application/json',
  });

  const formData = new FormData();
  formData.append('file', blob, filename);
  formData.append('pinataMetadata', JSON.stringify({ name: filename }));
  formData.append('pinataOptions', JSON.stringify({ cidVersion: 1 }));

  return pinFormData(formData, blob.size, 'manifest');
};

export { uploadMediaWithFallback, uploadToCloudinary } from './cloudinaryFallback';
