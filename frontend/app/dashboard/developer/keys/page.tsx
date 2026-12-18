"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AlertCircle, Check, Copy, KeyRound, Loader2 } from "lucide-react";

import { useAuth } from "@/app/context/AuthContext";
import {
  createApiKey,
  listApiKeys,
  revokeApiKey,
  type ApiKey,
  type CreatedApiKey,
} from "@/services/apiKeyService";

const MAX_NAME_LENGTH = 64;

const CARD =
  "rounded-2xl border border-gray-200 bg-white p-6 dark:border-white/10 dark:bg-white/[0.03]";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";
const PRIMARY = `inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS}`;
const SECONDARY = `inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60 dark:border-white/10 dark:text-gray-200 dark:hover:bg-white/5 ${FOCUS}`;

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

function ErrorMessage({ children }: { children: string }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-300"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      {children}
    </p>
  );
}

export default function ApiKeysPage() {
  const { token } = useAuth();

  const [keys, setKeys] = useState<ApiKey[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<CreatedApiKey | null>(null);
  const [copied, setCopied] = useState(false);

  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // State updates are async, so a ref is what stops a double submit.
  const creatingRef = useRef(false);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    listApiKeys(token, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setKeys(data);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoadError(errorText(error));
      });
    return () => controller.abort();
  }, [token, reload]);

  const retry = useCallback(() => {
    setLoadError(null);
    setReload((value) => value + 1);
  }, []);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || creatingRef.current || !name.trim()) return;
    creatingRef.current = true;
    setCreating(true);
    setActionError(null);
    try {
      const result = await createApiKey(token, name.trim());
      setCreated(result);
      setCopied(false);
      setName("");
      setKeys((current) => (current ? [...current, result.details] : current));
    } catch (error) {
      setActionError(errorText(error));
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  }

  async function handleCopy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setActionError("Could not copy. Select the key and copy it manually.");
    }
  }

  async function handleRevoke(id: string) {
    if (!token) return;
    setRevokingId(id);
    setActionError(null);
    try {
      await revokeApiKey(token, id);
      setKeys((current) => current?.filter((key) => key.id !== id) ?? current);
      // Do not leave a revoked key on screen as if it could still be used.
      setCreated((current) => (current?.details.id === id ? null : current));
      setConfirmingId(null);
    } catch (error) {
      setActionError(errorText(error));
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white">
          <KeyRound className="h-6 w-6 text-primary" aria-hidden />
          API keys
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Send a key in the <code>x-api-key</code> header. Treat it like a password.
        </p>
      </header>

      <form onSubmit={handleCreate} className={CARD}>
        <label
          htmlFor="api-key-name"
          className="block text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          Key name
        </label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <input
            id="api-key-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={MAX_NAME_LENGTH}
            placeholder="e.g. Production server"
            className={`w-full rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm text-gray-900 dark:border-white/10 dark:bg-white/[0.03] dark:text-white ${FOCUS}`}
          />
          <button type="submit" disabled={creating || !name.trim()} className={`${PRIMARY} shrink-0`}>
            {creating && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {creating ? "Generating..." : "Generate key"}
          </button>
        </div>
      </form>

      {actionError && <ErrorMessage>{actionError}</ErrorMessage>}

      {created && (
        <section
          aria-labelledby="new-key-title"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-6 dark:border-amber-500/40 dark:bg-amber-900/20"
        >
          <h2 id="new-key-title" className="font-semibold text-amber-900 dark:text-amber-200">
            Copy your new key now
          </h2>
          <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">
            It is shown only once and cannot be recovered.
          </p>
          <code
            data-testid="new-api-key"
            className="mt-3 block break-all rounded-lg bg-white p-3 text-sm text-gray-900 dark:bg-black/30 dark:text-white"
          >
            {created.key}
          </code>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => handleCopy(created.key)} className={SECONDARY}>
              {copied ? (
                <Check className="h-4 w-4" aria-hidden />
              ) : (
                <Copy className="h-4 w-4" aria-hidden />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
            <button type="button" onClick={() => setCreated(null)} className={SECONDARY}>
              Done
            </button>
          </div>
        </section>
      )}

      <section className={CARD} aria-labelledby="active-keys-title">
        <h2 id="active-keys-title" className="font-semibold text-gray-900 dark:text-white">
          Active keys
        </h2>

        {loadError ? (
          <div className="mt-4 space-y-3">
            <ErrorMessage>{loadError}</ErrorMessage>
            <button type="button" onClick={retry} className={SECONDARY}>
              Try again
            </button>
          </div>
        ) : keys === null ? (
          <p role="status" className="mt-4 flex items-center gap-2 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Loading your keys...
          </p>
        ) : keys.length === 0 ? (
          <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
            You have no active API keys.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-gray-100 dark:divide-white/10">
            {keys.map((key) => (
              <li
                key={key.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-gray-900 dark:text-white">{key.name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    <span className="font-mono">
                      {key.prefix ? `${key.prefix}...` : `ID ${key.id.slice(0, 8)}`}
                    </span>
                    {key.createdAt &&
                      ` · Created ${new Date(key.createdAt).toLocaleDateString()}`}
                  </p>
                </div>
                {confirmingId === key.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                      Apps using it will stop working.
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRevoke(key.id)}
                      disabled={revokingId !== null}
                      className={`rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 ${FOCUS}`}
                    >
                      {revokingId === key.id ? "Revoking..." : "Confirm revoke"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingId(null)}
                      disabled={revokingId !== null}
                      className={SECONDARY}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingId(key.id)}
                    aria-label={`Revoke ${key.name}`}
                    className={SECONDARY}
                  >
                    Revoke
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
