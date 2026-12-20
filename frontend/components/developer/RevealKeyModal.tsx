"use client";

import React, { useState } from "react";
import { AlertTriangle, Check, Copy, Loader2 } from "lucide-react";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/Modal";
import { copyTextToClipboard } from "@/components/ui/CopyToClipboard";

export interface RevealKeyModalProps {
  /** The plaintext secret, or null when there is nothing to reveal. */
  apiKey: string | null;
  /**
   * Called when the user closes the dialog. The owner must drop its copy of the
   * secret here (set `apiKey` back to null).
   */
  onClose: () => void;
  /** True while the secret is being generated. */
  isLoading?: boolean;
  /** Why generation failed, if it did. */
  error?: string | null;
  onRetry?: () => void;
  /** Dialog heading. */
  title?: string;
  /** What the secret is called in the body text and button labels. */
  secretName?: string;
}

const SECONDARY_BUTTON =
  "rounded-lg px-4 py-2 text-sm font-medium text-gray-300 hover:bg-white/10";
const PRIMARY_BUTTON =
  "rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50";

function RevealedSecret({
  secret,
  secretName,
  onDone,
}: {
  secret: string;
  secretName: string;
  onDone: () => void;
}) {
  const [hasSaved, setHasSaved] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  const handleCopy = async () => {
    setCopyState((await copyTextToClipboard(secret)) ? "copied" : "failed");
  };

  return (
    <>
      <ModalBody className="space-y-4 text-sm text-gray-300">
        <p className="flex items-start gap-2 rounded-lg border border-yellow-700 bg-yellow-900/30 p-3 text-yellow-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Copy your {secretName} now. It is shown only once and cannot be viewed again after you
            close this dialog.
          </span>
        </p>

        <code
          className="block select-all break-all rounded-lg border border-white/10 bg-black/30 p-3 font-mono text-white"
          data-testid="revealed-secret"
        >
          {secret}
        </code>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
        >
          {copyState === "copied" ? (
            <Check className="h-3.5 w-3.5 text-green-400" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Copy {secretName}
        </button>
        <p role="status" aria-live="polite" className="text-xs">
          {copyState === "copied" && "Copied to clipboard."}
          {copyState === "failed" && "Could not copy. Select the text above and copy it manually."}
        </p>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={hasSaved}
            onChange={(event) => setHasSaved(event.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          I have saved my {secretName} somewhere safe
        </label>
      </ModalBody>
      <ModalFooter>
        <button type="button" onClick={onDone} disabled={!hasSaved} className={PRIMARY_BUTTON}>
          Done
        </button>
      </ModalFooter>
    </>
  );
}

/**
 * Reveals a newly generated secret exactly once.
 *
 * Escape and overlay clicks are ignored while the secret is on screen, so it
 * cannot be lost by accident. After "Done" the same value is not rendered
 * again by this instance, even if the owner passes it back in.
 */
export default function RevealKeyModal({
  apiKey,
  onClose,
  isLoading = false,
  error = null,
  onRetry,
  title = "Your new API key",
  secretName = "API key",
}: RevealKeyModalProps) {
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const secret = apiKey && apiKey !== dismissedKey ? apiKey : null;
  const hasError = !isLoading && !secret && Boolean(error);

  const handleDone = () => {
    setDismissedKey(secret);
    onClose();
  };

  return (
    <Modal
      open={isLoading || hasError || secret !== null}
      onClose={hasError ? onClose : () => {}}
    >
      <ModalHeader>
        <h2 className="text-lg font-bold text-white">{title}</h2>
      </ModalHeader>

      {isLoading ? (
        <ModalBody>
          <p role="status" className="flex items-center gap-2 py-6 text-sm text-gray-300">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            Generating your {secretName}…
          </p>
        </ModalBody>
      ) : secret ? (
        <RevealedSecret key={secret} secret={secret} secretName={secretName} onDone={handleDone} />
      ) : (
        <>
          <ModalBody>
            <p role="alert" className="text-sm text-red-300">{error}</p>
          </ModalBody>
          <ModalFooter>
            <button type="button" onClick={onClose} className={SECONDARY_BUTTON}>
              Close
            </button>
            {onRetry && (
              <button type="button" onClick={onRetry} className={PRIMARY_BUTTON}>
                Try again
              </button>
            )}
          </ModalFooter>
        </>
      )}
    </Modal>
  );
}
