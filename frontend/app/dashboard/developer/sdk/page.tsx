"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { fetchChangelog, fetchRateLimit, type RateLimit, type Release } from "./data";
import { highlightSample, languages, samples, type Language } from "./samples";

const card = "min-w-0 rounded-2xl border border-gray-200 bg-white p-4 sm:p-6 dark:border-white/10 dark:bg-white/[0.03]";
const heading = "text-lg font-semibold text-gray-900 dark:text-white";
const muted = "text-sm text-gray-600 dark:text-gray-400";
const button = "rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 dark:border-white/15 dark:hover:bg-white/10";
const codePanel = "overflow-x-auto rounded-xl bg-slate-950 p-4 text-sm leading-6 text-slate-100 [&_.keyword]:text-violet-300 [&_.string]:text-emerald-300 [&_.builtin]:text-sky-300 [&_.function]:text-sky-300 [&_.number]:text-amber-200 [&_.comment]:text-slate-400";
const envExample = "STELLARPROOF_API_URL=YOUR_API_BASE_URL\nSTELLARPROOF_API_KEY=YOUR_API_KEY";

type LoadState<T> = { status: "loading" } | { status: "error" } | { status: "ready"; data: T };

function AuthConfiguration({ onVerified }: { onVerified: (usage: RateLimit | null) => void }) {
  const keyInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => () => request.current?.abort(), []);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = keyInput.current;
    const apiKey = input?.value.trim();
    if (!input || !apiKey || request.current) return;
    input.value = "";
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setMessage("");
    try {
      const usage = await fetchRateLimit({ apiKey }, controller.signal);
      if (controller.signal.aborted) return;
      onVerified(usage);
      setMessage("API key authenticated.");
    } catch (error) {
      if (!controller.signal.aborted) {
        setMessage(error instanceof Error ? error.message : "Could not verify the API key.");
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <section className={card} aria-labelledby="sdk-auth">
      <h2 id="sdk-auth" className={heading}>API key setup</h2>
      <p className={muted}>Create a key in <Link className="text-primary underline dark:text-primary-light" href="/dashboard/developer/keys">API Keys</Link>. Replace the placeholders in your server environment.</p>
      <pre className={codePanel + " my-4"}><code>{envExample}</code></pre>
      <form onSubmit={verify}>
        <label htmlFor="sdk-key" className="text-sm font-medium">Test an API key</label>
        <div className="mt-2 flex flex-wrap gap-2">
          <input id="sdk-key" ref={keyInput} type="password" autoComplete="off" spellCheck={false}
            required disabled={pending} className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-primary dark:border-white/20" />
          <button type="submit" disabled={pending} className={button}>{pending ? "Checking…" : "Verify key"}</button>
        </div>
        <p role="status" className={muted + " mt-2"}>{message}</p>
      </form>
    </section>
  );
}

function Samples() {
  const [language, setLanguage] = useState<Language>("javascript");
  const [message, setMessage] = useState("");
  function select(id: Language) {
    setLanguage(id);
    setMessage("");
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = languages.length - 1;
    let next: number;
    switch (event.key) {
      case "ArrowRight": next = (index + 1) % languages.length; break;
      case "ArrowLeft": next = (index + last) % languages.length; break;
      case "Home": next = 0; break;
      case "End": next = last; break;
      default: return;
    }
    event.preventDefault();
    const id = languages[next].id;
    select(id);
    document.getElementById("sdk-tab-" + id)?.focus();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(samples[language]);
      setMessage("Sample copied.");
    } catch {
      setMessage("Could not copy. Select the sample to copy it manually.");
    }
  }

  return (
    <section className={card} aria-labelledby="sdk-samples">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="sdk-samples" className={heading}>Code samples</h2>
          <p className={muted}>Read the current API rate limit from your server.</p>
        </div>
        <button className={button} type="button" onClick={copy}>Copy sample</button>
      </div>
      <div role="tablist" aria-label="Sample language" className="mb-3 flex flex-wrap gap-2">
        {languages.map(({ id, label }, index) => (
          <button key={id} id={"sdk-tab-" + id} role="tab" type="button"
            aria-selected={id === language} aria-controls={"sdk-panel-" + id}
            tabIndex={id === language ? 0 : -1}
            onClick={() => select(id)} onKeyDown={(event) => navigate(event, index)}
            className={button + (id === language ? " border-primary text-primary dark:border-primary-light dark:text-primary-light" : "")}>
            {label}
          </button>
        ))}
      </div>
      {languages.map(({ id }) => (
        <div key={id} id={"sdk-panel-" + id} role="tabpanel" hidden={id !== language}
          aria-labelledby={"sdk-tab-" + id} tabIndex={0}>
          {id === language && <pre className={codePanel}><code dangerouslySetInnerHTML={{ __html: highlightSample(id) }} /></pre>}
        </div>
      ))}
      <p role="status" className={muted + " mt-2"}>{message}</p>
    </section>
  );
}

function Usage({ state, refresh }: { state: LoadState<RateLimit | null>; refresh: () => void }) {
  const usage = state.status === "ready" ? state.data : null;
  return (
    <section className={card} aria-labelledby="sdk-usage">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="sdk-usage" className={heading}>API rate limit</h2>
        <button className={button} onClick={refresh} disabled={state.status === "loading"}>Refresh usage</button>
      </div>
      <p className={muted + " mt-1"}>Requests in the current API window for this IP address.</p>
      <div className="mt-4" aria-live="polite">
        {state.status === "loading" && <p className={muted}>Loading API usage…</p>}
        {state.status === "error" && <p role="alert">Could not load API usage. Try refreshing.</p>}
        {state.status === "ready" && !usage && <p className={muted}>The server did not report a rate limit.</p>}
        {usage && (
          <>
            <progress className="h-3 w-full accent-primary" aria-label="Consumed requests" value={usage.limit - usage.remaining} max={usage.limit} />
            <p className={muted + " mt-2"}>{usage.limit - usage.remaining} of {usage.limit} used · {usage.remaining} remaining</p>
            {usage.resetSeconds !== null && <p className={muted}>Time to reset at last check: {usage.resetSeconds} seconds.</p>}
          </>
        )}
      </div>
    </section>
  );
}

function Changelog() {
  const [state, setState] = useState<LoadState<Release[]>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetchChangelog(controller.signal).then((data) => {
      if (!controller.signal.aborted) setState({ status: "ready", data });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ status: "error" });
    });
    return () => controller.abort();
  }, [attempt]);

  return (
    <section className={card} aria-labelledby="sdk-changelog">
      <h2 id="sdk-changelog" className={heading}>SDK changelog</h2>
      <div className="mt-4">
        {state.status === "loading" && <p role="status" className={muted}>Loading releases…</p>}
        {state.status === "error" && (
          <div role="alert">
            <p className={muted}>Could not load SDK releases.</p>
            <button className={button + " mt-2"} onClick={() => { setState({ status: "loading" }); setAttempt(attempt + 1); }}>Retry</button>
          </div>
        )}
        {state.status === "ready" && state.data.length === 0 && <p className={muted}>No SDK releases have been published.</p>}
        {state.status === "ready" && state.data.length > 0 && (
          <ul className="divide-y divide-gray-200 dark:divide-white/10">
            {state.data.map(({ version, title, notes, publishedAt }) => (
              <li key={version} className="py-3 first:pt-0">
                <details>
                  <summary className="cursor-pointer font-medium">
                    {title}{title !== version && <span className={muted}> · {version}</span>}
                  </summary>
                  <time className={muted} dateTime={publishedAt}>{publishedAt.slice(0, 10)}</time>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm">{notes || "No release notes."}</p>
                </details>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default function SdkPage() {
  const { token } = useAuth();
  const [usage, setUsage] = useState<LoadState<RateLimit | null>>({ status: "loading" });
  const [refresh, setRefresh] = useState(0);
  const usageRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    usageRequest.current = controller;
    fetchRateLimit({ token }, controller.signal).then((data) => {
      if (!controller.signal.aborted) setUsage({ status: "ready", data });
    }).catch(() => {
      if (!controller.signal.aborted) setUsage({ status: "error" });
    });
    return () => controller.abort();
  }, [token, refresh]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 text-gray-900 dark:text-gray-100">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">SDK</h1>
        <p className={muted + " mt-2"}>Connect your integration and inspect its API responses.</p>
      </header>
      <div className="grid gap-6 xl:grid-cols-2">
        <AuthConfiguration onVerified={(data) => {
          usageRequest.current?.abort();
          setUsage({ status: "ready", data });
        }} />
        <Usage state={usage} refresh={() => { setUsage({ status: "loading" }); setRefresh(refresh + 1); }} />
      </div>
      <Samples />
      <Changelog />
    </div>
  );
}
