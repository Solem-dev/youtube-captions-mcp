"use client";

import { formatTimestamp, type TranscriptSegment } from "@/lib/youtube";

interface TranscriptListProps {
  segments: TranscriptSegment[];
  query: string;
  onJump: (seconds: number) => void;
}

/**
 * Scrollable list of transcript segments. Each row has:
 * - a clickable timestamp button (jumps to that moment on YouTube)
 * - highlighted text showing current search matches
 *
 * Filtering is done in the parent so the toolbar's match count and this
 * list stay in sync without computing the same filter twice.
 */
export function TranscriptList({ segments, query, onJump }: TranscriptListProps) {
  const normalisedQuery = query.trim().toLowerCase();

  if (segments.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
        {normalisedQuery.length > 0
          ? `No transcript segments match "${query}"`
          : "Transcript is empty"}
      </div>
    );
  }

  return (
    <ol className="scroll-thin max-h-[70vh] overflow-y-auto divide-y divide-neutral-200 dark:divide-neutral-800">
      {segments.map((segment, index) => (
        <li
          key={`${segment.offsetSeconds}-${index}`}
          className="flex items-start gap-3 px-4 py-3 transition hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
        >
          <button
            type="button"
            onClick={() => onJump(segment.offsetSeconds)}
            className="shrink-0 rounded-md bg-neutral-100 px-2 py-1 font-mono text-xs text-brand hover:bg-brand hover:text-white dark:bg-neutral-800 dark:text-brand dark:hover:bg-brand dark:hover:text-white"
            aria-label={`Jump to ${formatTimestamp(segment.offsetSeconds)}`}
            title={`Open at ${formatTimestamp(segment.offsetSeconds)} on YouTube`}
          >
            {formatTimestamp(segment.offsetSeconds)}
          </button>
          <p className="flex-1 text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
            <HighlightedText text={segment.text} query={normalisedQuery} />
          </p>
        </li>
      ))}
    </ol>
  );
}

interface HighlightedTextProps {
  text: string;
  query: string;
}

/**
 * Wrap each case-insensitive match of `query` inside the text in a `<mark>`.
 */
function HighlightedText({ text, query }: HighlightedTextProps) {
  if (query.length === 0) return <>{text}</>;

  const pieces: Array<{ text: string; match: boolean }> = [];
  const lowerText = text.toLowerCase();
  let cursor = 0;

  while (cursor < text.length) {
    const hit = lowerText.indexOf(query, cursor);
    if (hit === -1) {
      pieces.push({ text: text.slice(cursor), match: false });
      break;
    }
    if (hit > cursor) {
      pieces.push({ text: text.slice(cursor, hit), match: false });
    }
    pieces.push({ text: text.slice(hit, hit + query.length), match: true });
    cursor = hit + query.length;
  }

  return (
    <>
      {pieces.map((piece, index) =>
        piece.match ? (
          <mark key={index}>{piece.text}</mark>
        ) : (
          <span key={index}>{piece.text}</span>
        ),
      )}
    </>
  );
}
