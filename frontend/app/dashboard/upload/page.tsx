"use client";

import React, { useCallback } from "react";
import BulkUploadSelector, {
  type UploadFileHandler,
} from "@/components/upload/BulkUploadSelector";

const PINATA_PIN_URL = "https://api.pinata.cloud/pinning/pinFileToIPFS";

function uploadToPinataWithProgress(
  file: File,
  jwt: string,
  {
    onProgress,
    signal,
  }: {
    onProgress: (percent: number) => void;
    signal: AbortSignal;
  },
) {
  return new Promise<{ success: boolean; cid?: string; error?: string }>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", PINATA_PIN_URL, true);
    xhr.setRequestHeader("Authorization", `Bearer ${jwt}`);

    const handleAbort = () => xhr.abort();
    signal.addEventListener("abort", handleAbort, { once: true });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      signal.removeEventListener("abort", handleAbort);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText) as { IpfsHash?: string };
          resolve({ success: true, cid: data.IpfsHash });
        } catch {
          resolve({ success: false, error: "Invalid response from IPFS gateway." });
        }
      } else {
        resolve({ success: false, error: `Upload failed with status ${xhr.status}.` });
      }
    };

    xhr.onerror = () => {
      signal.removeEventListener("abort", handleAbort);
      resolve({ success: false, error: "Network error during file upload." });
    };

    xhr.onabort = () => {
      signal.removeEventListener("abort", handleAbort);
      resolve({ success: false, error: "Upload canceled." });
    };

    const formData = new FormData();
    formData.append("file", file);
    formData.append("pinataMetadata", JSON.stringify({ name: file.name }));
    formData.append("pinataOptions", JSON.stringify({ cidVersion: 1 }));
    xhr.send(formData);
  });
}

export default function BulkUploadPage() {
  const handleUploadFile = useCallback<UploadFileHandler>(async (file, helpers) => {
    const jwt = process.env.NEXT_PUBLIC_PINATA_JWT;
    if (!jwt) {
      return {
        success: false,
        error: "Storage configuration error: Pinata JWT is not configured.",
      };
    }
    return uploadToPinataWithProgress(file, jwt, helpers);
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Bulk Media Upload
        </h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Select or drop multiple images and videos to validate, queue, and upload to IPFS.
        </p>
      </div>

      <BulkUploadSelector onUploadFile={handleUploadFile} />
    </div>
  );
}
