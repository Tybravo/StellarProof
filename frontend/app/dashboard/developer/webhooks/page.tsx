"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Loader2, Send, Webhook as WebhookIcon } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import RevealKeyModal from "@/components/developer/RevealKeyModal";
import {
  createWebhook,
  listWebhooks,
  sendTestWebhook,
  WEBHOOK_EVENTS,
  type Webhook,
  type WebhookEvent,
  type WebhookTestResult,
} from "@/services/webhookService";

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

const eventValues = WEBHOOK_EVENTS.map((event) => event.value) as [
  WebhookEvent,
  ...WebhookEvent[],
];

const webhookSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "Enter your endpoint URL")
    .max(2048, "URL must be 2048 characters or fewer")
    .superRefine((value, ctx) => {
      if (!value) return;
      const url = parseUrl(value);
      let message: string | null = null;
      if (!url) {
        message = "Enter a full URL, such as https://example.com/webhooks";
      } else if (
        url.protocol !== "https:" &&
        !(url.protocol === "http:" && LOCAL_HOSTS.includes(url.hostname))
      ) {
        message = "Use an https:// URL (http:// is allowed for localhost only)";
      } else if (url.username || url.password) {
        message = "Remove the username and password from the URL";
      }
      if (message) ctx.addIssue({ code: "custom", message });
    }),
  events: z.array(z.enum(eventValues)).min(1, "Select at least one event"),
});

type WebhookFormValues = z.infer<typeof webhookSchema>;

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong. Please try again.";
}

export default function WebhooksPage() {
  const { token } = useAuth();
  const { addToast } = useToast();

  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testEventById, setTestEventById] = useState<Record<string, WebhookEvent>>({});
  const [testResultById, setTestResultById] = useState<Record<string, WebhookTestResult>>({});
  const [testErrorById, setTestErrorById] = useState<Record<string, string>>({});

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<WebhookFormValues>({
    resolver: zodResolver(webhookSchema),
    defaultValues: { url: "", events: ["verification.completed", "verification.failed"] },
  });

  useEffect(() => {
    const controller = new AbortController();

    listWebhooks({ token, signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        // Keep anything saved while this request was still in flight.
        setWebhooks((current) => [
          ...current.filter((item) => !data.some((other) => other.id === item.id)),
          ...data,
        ]);
        setLoadError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setLoadError(errorMessage(err));
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [token, reloadToken]);

  const handleRetry = useCallback(() => {
    setIsLoading(true);
    setLoadError(null);
    setReloadToken((value) => value + 1);
  }, []);

  const onSubmit = handleSubmit(async (values) => {
    setSaveError(null);
    try {
      const created = await createWebhook(values, { token });
      setWebhooks((current) => [created.webhook, ...current]);
      setSecret(created.secret);
      reset();
      addToast({ type: "success", message: "Webhook saved." });
    } catch (err) {
      setSaveError(errorMessage(err));
    }
  });

  const handleSendTest = useCallback(
    async (webhook: Webhook) => {
      const fallbackEvent = (webhook.events.find((e) =>
        WEBHOOK_EVENTS.some((item) => item.value === e),
      ) ?? "verification.completed") as WebhookEvent;
      const event = testEventById[webhook.id] ?? fallbackEvent;

      setTestingId(webhook.id);
      setTestErrorById((prev) => {
        const next = { ...prev };
        delete next[webhook.id];
        return next;
      });

      try {
        const result = await sendTestWebhook(webhook.id, event, { token });
        setTestResultById((prev) => ({ ...prev, [webhook.id]: result }));
        addToast({
          type: result.ok ? "success" : "error",
          message: `Test webhook returned HTTP ${result.statusCode}.`,
        });
      } catch (err) {
        setTestErrorById((prev) => ({ ...prev, [webhook.id]: errorMessage(err) }));
      } finally {
        setTestingId((current) => (current === webhook.id ? null : current));
      }
    },
    [addToast, testEventById, token],
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10">
          <WebhookIcon className="h-5 w-5 text-primary" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Webhooks</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Receive verification status payloads at your own endpoint.
          </p>
        </div>
      </div>

      <form
        onSubmit={onSubmit}
        noValidate
        aria-label="Add webhook"
        className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-darkblue"
      >
        <div>
          <label htmlFor="webhook-url" className="block text-sm font-semibold text-gray-900 dark:text-white">
            Endpoint URL
          </label>
          <input
            id="webhook-url"
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="https://example.com/webhooks/stellarproof"
            aria-invalid={errors.url ? true : undefined}
            aria-describedby={errors.url ? "webhook-url-error" : undefined}
            className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary dark:border-white/10 dark:bg-white/5 dark:text-white"
            {...register("url")}
          />
          {errors.url && (
            <p id="webhook-url-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
              {errors.url.message}
            </p>
          )}
        </div>

        <fieldset aria-describedby={errors.events ? "webhook-events-error" : undefined}>
          <legend className="text-sm font-semibold text-gray-900 dark:text-white">Events to send</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {WEBHOOK_EVENTS.map((event) => (
              <label key={event.value} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input type="checkbox" value={event.value} className="h-4 w-4 accent-primary" {...register("events")} />
                {event.label}
              </label>
            ))}
          </div>
          {errors.events && (
            <p id="webhook-events-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
              {errors.events.message}
            </p>
          )}
        </fieldset>

        {saveError && (
          <p role="alert" className="flex items-start gap-2 text-sm text-red-600 dark:text-red-400">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {saveError}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {isSubmitting ? "Saving…" : "Save webhook"}
        </button>
      </form>

      <section aria-labelledby="registered-webhooks" className="space-y-3">
        <h2 id="registered-webhooks" className="text-lg font-bold text-gray-900 dark:text-white">
          Registered endpoints
        </h2>

        {isLoading && (
          <p role="status" className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading webhooks…
          </p>
        )}

        {loadError && (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-600 dark:text-red-400">
            <span>{loadError}</span>
            <button type="button" onClick={handleRetry} className="font-semibold underline">
              Try again
            </button>
          </div>
        )}

        {!isLoading && !loadError && webhooks.length === 0 && (
          <p className="text-sm text-gray-500 dark:text-gray-400">No webhooks registered yet.</p>
        )}

        {webhooks.length > 0 && (
          <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white dark:divide-white/5 dark:border-white/10 dark:bg-darkblue">
            {webhooks.map((webhook) => {
              const selectedEvent = (testEventById[webhook.id] ??
                webhook.events.find((e) => WEBHOOK_EVENTS.some((item) => item.value === e)) ??
                "verification.completed") as WebhookEvent;
              const isTesting = testingId === webhook.id;
              const testResult = testResultById[webhook.id];
              const testError = testErrorById[webhook.id];

              return (
                <li key={webhook.id} className="space-y-3 px-4 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="break-all text-sm font-medium text-gray-900 dark:text-white">
                        {webhook.url}
                      </span>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {webhook.events.join(", ")}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {webhook.isActive ? "Active" : "Paused"}
                      </span>
                      <select
                        aria-label={`Test event for ${webhook.url}`}
                        value={selectedEvent}
                        onChange={(e) =>
                          setTestEventById((prev) => ({
                            ...prev,
                            [webhook.id]: e.target.value as WebhookEvent,
                          }))
                        }
                        className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
                      >
                        {WEBHOOK_EVENTS.map((event) => (
                          <option key={event.value} value={event.value}>
                            {event.value}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleSendTest(webhook)}
                        disabled={isTesting}
                        aria-label={`Send test webhook to ${webhook.url}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10"
                      >
                        {isTesting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {isTesting ? "Sending…" : "Send test"}
                      </button>
                    </div>
                  </div>

                  {testError && (
                    <p
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300"
                    >
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {testError}
                    </p>
                  )}

                  {testResult && (
                    <div
                      data-testid={`webhook-test-response-${webhook.id}`}
                      className="space-y-2 rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs dark:border-white/10 dark:bg-white/5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={
                            testResult.ok
                              ? "rounded-full bg-green-100 px-2 py-0.5 font-semibold text-green-700 dark:bg-green-900/30 dark:text-green-300"
                              : "rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700 dark:bg-red-900/30 dark:text-red-300"
                          }
                        >
                          HTTP {testResult.statusCode}
                        </span>
                        <span className="text-gray-500 dark:text-gray-400">
                          {testResult.event} · {testResult.durationMs}ms
                        </span>
                      </div>
                      <pre className="overflow-x-auto rounded-lg bg-gray-900 p-2.5 font-mono text-[11px] text-gray-100">
                        {JSON.stringify(testResult.responseBody, null, 2)}
                      </pre>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <RevealKeyModal
        apiKey={secret}
        onClose={() => setSecret(null)}
        title="Webhook signing secret"
        secretName="signing secret"
      />
    </div>
  );
}
