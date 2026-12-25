"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Hash } from "lucide-react";
import CopyToClipboard from "@/components/ui/CopyToClipboard";

export interface ExpandableCodeBlockProps {
  /** Raw source code or JSON snippet to display. */
  code: string;
  /** Language label shown in the header bar (e.g. "typescript", "json", "bash"). */
  language?: string;
  /** Optional title displayed next to the language badge. */
  title?: string;
  /** Collapse code samples longer than this line threshold. Defaults to 12. */
  maxCollapsedLines?: number;
  /** Whether long code blocks start expanded. Defaults to false. */
  defaultExpanded?: boolean;
  /** Whether line numbers are visible initially. Defaults to true. */
  showLineNumbersByDefault?: boolean;
  className?: string;
}

/**
 * Code block with toggleable line numbers, collapse/expand controls for long
 * snippets, and one-click copy support.
 */
export default function ExpandableCodeBlock({
  code,
  language = "text",
  title,
  maxCollapsedLines = 12,
  defaultExpanded = false,
  showLineNumbersByDefault = true,
  className = "",
}: ExpandableCodeBlockProps) {
  const lines = useMemo(() => code.split("\n"), [code]);
  const isCollapsible = lines.length > maxCollapsedLines;

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [showLineNumbers, setShowLineNumbers] = useState(showLineNumbersByDefault);

  const visibleLines =
    isCollapsible && !expanded ? lines.slice(0, maxCollapsedLines) : lines;

  return (
    <div
      className={`overflow-hidden rounded-xl border border-gray-200 bg-gray-950 text-gray-100 dark:border-white/10 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-gray-900 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="rounded bg-primary/20 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-primary-light">
            {language}
          </span>
          {title && (
            <span className="truncate text-xs font-medium text-gray-300">
              {title}
            </span>
          )}
          <span className="text-[11px] text-gray-400">
            {lines.length} {lines.length === 1 ? "line" : "lines"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowLineNumbers((prev) => !prev)}
            aria-pressed={showLineNumbers}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-gray-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <Hash className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showLineNumbers ? "Hide line numbers" : "Show line numbers"}</span>
          </button>

          {isCollapsible && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-primary-light transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              {expanded ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Collapse</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Expand all {lines.length} lines</span>
                </>
              )}
            </button>
          )}

          <CopyToClipboard
            value={code}
            label={title ? `${title} code` : "code snippet"}
            className="text-gray-300 hover:bg-white/10 hover:text-white dark:hover:bg-white/10"
          />
        </div>
      </div>

      <div className="relative overflow-x-auto p-3 font-mono text-xs leading-6">
        <pre className="m-0">
          <code>
            {visibleLines.map((line, index) => (
              <div key={index} className="flex">
                {showLineNumbers && (
                  <span
                    aria-hidden="true"
                    className="mr-4 inline-block w-8 shrink-0 select-none text-right text-gray-500"
                  >
                    {index + 1}
                  </span>
                )}
                <span className="whitespace-pre text-gray-100">
                  {line.length > 0 ? line : " "}
                </span>
              </div>
            ))}
          </code>
        </pre>

        {isCollapsible && !expanded && (
          <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 text-[11px] text-gray-400">
            <span>
              Showing {maxCollapsedLines} of {lines.length} lines
            </span>
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="font-medium text-primary-light hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded"
            >
              Show remaining {lines.length - maxCollapsedLines} lines
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
