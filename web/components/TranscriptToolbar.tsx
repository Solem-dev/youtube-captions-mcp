"use client";

import { useState } from "react";

import {
  segmentsToPlainText,
  segmentsToSrt,
  type TranscriptSegment,
} from "@/lib/youtube";

interface TranscriptToolbarProps {
  segments: TranscriptSegment[];
  visibleSegments: TranscriptSegment[];
  title: string;
  query: string;
  onQueryChange: (value: string) => void;
  matchCount: number;
}

/**
 * Sticky header above the transcript with:
 * - a search box (debounced by React state)
 * - copy-all / copy-visible / download buttons
 *
 * `visibleSegments` is the subset filtered by the current search query so the
 * user can copy or download just the matches.
 */
export function TranscriptToolbar({
  segments,
  visibleSegments,
  title,
  query,
  onQueryChange,
  matchCount,
}: TranscriptToolbarProps) {
  const [copied, setCopied] = useState<null | "all" | "visible">(null);

  const handleCopy = async (scope: "all" | "visible") => {
    const source = scope === "all" ? segments : visibleSegments;
    if (source.length === 0) return;
    try {
      await navigator.clipboard.writeText(segmentsToPlainText(source));
      setCopied(scope);
      window.setTimeout(() => setCopied(null), 1500);
    } catch (err) {
      console.error("Clipboard write failed", err);
    }
  };

  const handleDownload = (format: "txt" | "srt") => {
    const content =
      format === "txt" ? segmentsToPlainText(segments) : segmentsToSrt(segments);
    const blob = new Blob([content], {
      type: format === "txt" ? "text/plain;charset=utf-8" : "application/x-subrip",
    });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `${sanitiseFileName(title)}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(href);
  };

  return (
    <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-neutral-200 bg-white/80 p-4 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/80 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search inside transcript…"
          aria-label="Search transcript"
          className="w-full rounded-lg border border-neutral-200 bg-white px-4 py-2 pr-24 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-brand focus:outline-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:placeholder:text-neutral-500"
        />
        {query.length > 0 && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-neutral-500 dark:text-neutral-400">
            {matchCount} match{matchCount === 1 ? "" : "es"}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ToolbarButton
          label={copied === "all" ? "Copied!" : "Copy all"}
          onClick={() => handleCopy("all")}
        />
        {query.length > 0 && (
          <ToolbarButton
            label={copied === "visible" ? "Copied!" : `Copy matches (${matchCount})`}
            onClick={() => handleCopy("visible")}
            disabled={matchCount === 0}
          />
        )}
        <ToolbarButton label=".txt" onClick={() => handleDownload("txt")} />
        <ToolbarButton label=".srt" onClick={() => handleDownload("srt")} />
      </div>
    </div>
  );
}

interface ToolbarButtonProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

function ToolbarButton({ label, onClick, disabled }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center justify-center rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
    >
      {label}
    </button>
  );
}

/**
 * Strip characters that are unsafe or awkward in a downloaded filename,
 * while keeping it human-recognisable.
 */
function sanitiseFileName(title: string): string {
  return (
    title
      .replace(/[\\/:*?"<>|]+/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) || "transcript"
  );
}
