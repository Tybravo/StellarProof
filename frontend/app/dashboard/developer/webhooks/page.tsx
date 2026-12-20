"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Loader2, Webhook as WebhookIcon } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import RevealKeyModal from "@/components/developer/RevealKeyModal";
import {
  createWebhook,
  listWebhooks,
  WEBHOOK_EVENTS,
  type Webhook,
  type WebhookEvent,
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
            {webhooks.map((webhook) => (
              <li key={webhook.id} className="space-y-1 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="break-all text-sm font-medium text-gray-900 dark:text-white">
                    {webhook.url}
                  </span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {webhook.isActive ? "Active" : "Paused"}
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">{webhook.events.join(", ")}</p>
              </li>
            ))}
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
