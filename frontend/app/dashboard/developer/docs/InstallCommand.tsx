"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";

import CopyToClipboard from "@/components/ui/CopyToClipboard";

const managers = [
  { name: "npm", command: "npm install @stellarproof/sdk" },
  { name: "pnpm", command: "pnpm add @stellarproof/sdk" },
  { name: "yarn", command: "yarn add @stellarproof/sdk" },
];

export default function InstallCommand() {
  const id = useId();
  const [selected, setSelected] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    let next: number;
    switch (event.key) {
      case "ArrowLeft": next = (selected + managers.length - 1) % managers.length; break;
      case "ArrowRight": next = (selected + 1) % managers.length; break;
      case "Home": next = 0; break;
      case "End": next = managers.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setSelected(next);
    tabs.current[next]?.focus();
  }

  return (
    <section aria-labelledby={id + "-heading"} className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-6 dark:border-white/10 dark:bg-white/[0.03]">
      <h2 id={id + "-heading"} className="text-lg font-semibold">Install the SDK</h2>
      <p className="mb-4 mt-1 text-sm text-gray-600 dark:text-gray-400">
        Run the command in your project when your registry provides <code>@stellarproof/sdk</code>.
      </p>
      <div role="tablist" aria-label="Package manager" className="flex flex-wrap gap-2">
        {managers.map(({ name }, index) => (
          <button key={name} id={id + "-tab-" + name}
            ref={(element) => { tabs.current[index] = element; }}
            type="button" role="tab" aria-selected={selected === index}
            aria-controls={id + "-panel-" + name} tabIndex={selected === index ? 0 : -1}
            onClick={() => setSelected(index)} onKeyDown={navigate}
            className={"rounded-lg border px-3 py-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-primary " +
              (selected === index
                ? "border-primary text-primary dark:border-primary-light dark:text-primary-light"
                : "border-gray-200 hover:bg-gray-50 dark:border-white/15 dark:hover:bg-white/10")}>
            {name}
          </button>
        ))}
      </div>
      {managers.map(({ name, command }, index) => (
        <div key={name} id={id + "-panel-" + name} role="tabpanel"
          aria-labelledby={id + "-tab-" + name} hidden={selected !== index} tabIndex={0}>
          {selected === index && (
            <div className="mt-3 flex min-w-0 items-start gap-3 rounded-xl bg-slate-950 p-3 text-slate-100">
              <pre className="min-w-0 flex-1 overflow-x-auto py-1 text-sm"><code>{command}</code></pre>
              <CopyToClipboard value={command} label="install command" className="text-slate-200 hover:bg-slate-800" />
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
