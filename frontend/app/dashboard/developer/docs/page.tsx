"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

import InstallCommand from "./InstallCommand";
import { loadOpenApiDocument, type OpenApiDocument } from "./openapi";

function LoadingReference() {
  return (
    <p role="status" className="flex items-center gap-2 py-6 text-sm text-gray-600 dark:text-gray-400">
      <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
      Loading API specification…
    </p>
  );
}

const SwaggerReference = dynamic(() => import("./SwaggerReference"), {
  ssr: false,
  loading: LoadingReference,
});

type ReferenceState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; spec: OpenApiDocument };

export default function DeveloperApiDocsPage() {
  const [state, setState] = useState<ReferenceState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadOpenApiDocument(controller.signal).then((spec) => {
      if (!controller.signal.aborted) setState({ status: "ready", spec });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setState({
          status: "error",
          message: error instanceof Error ? error.message : "Could not load the API specification.",
        });
      }
    });
    return () => controller.abort();
  }, [attempt]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 text-gray-900 dark:text-gray-100">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">API Reference</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Explore StellarProof endpoints, parameters, and response schemas.</p>
      </header>
      <InstallCommand />
      {state.status === "loading" && <LoadingReference />}
      {state.status === "error" && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <p>{state.message}</p>
          <button type="button" className="mt-2 rounded px-1 py-2 font-semibold underline focus-visible:ring-2 focus-visible:ring-primary"
            onClick={() => { setState({ status: "loading" }); setAttempt((value) => value + 1); }}>
            Retry loading API reference
          </button>
        </div>
      )}
      {state.status === "ready" && (
        Object.keys(state.spec.paths).some((path) => path.startsWith("/"))
          ? <SwaggerReference spec={state.spec} />
          : <p role="status" className="text-sm text-gray-600 dark:text-gray-400">This API specification has no endpoints.</p>
      )}
    </div>
  );
}
