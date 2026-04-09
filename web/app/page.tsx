"use client";

import { useCallback, useMemo, useState } from "react";

import { ThemeToggle } from "@/components/ThemeToggle";
import { TranscriptList } from "@/components/TranscriptList";
import { TranscriptToolbar } from "@/components/TranscriptToolbar";
import { UrlForm } from "@/components/UrlForm";
import { VideoInfo } from "@/components/VideoInfo";
import type { TranscriptSegment, VideoMetadata } from "@/lib/youtube";

interface TranscriptResponse {
  videoId: string;
  canonicalUrl: string;
  metadata: VideoMetadata;
  language?: string;
  segments: TranscriptSegment[];
}

interface ErrorBody {
  error: { code: string; message: string };
}

/**
 * Top-level page. Owns the fetch state and wires together the URL form,
 * video info card, transcript toolbar, and transcript list.
 */
export default function Page() {
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(
    null,
  );
  const [data, setData] = useState<TranscriptResponse | null>(null);
  const [query, setQuery] = useState("");

  const handleSubmit = useCallback(async (url: string) => {
    setLoading(true);
    setError(null);
    setQuery("");
    try {
      const res = await fetch("/api/transcript", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      if (!res.ok) {
        const body = (await res.json()) as ErrorBody;
        setError(body.error ?? { code: "UNKNOWN", message: "Request failed" });
        setData(null);
        return;
      }
      const body = (await res.json()) as TranscriptResponse;
      setData(body);
    } catch (err) {
      setError({
        code: "NETWORK",
        message: err instanceof Error ? err.message : "Network error",
      });
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const filteredSegments = useMemo(() => {
    if (!data) return [];
    const normalised = query.trim().toLowerCase();
    if (normalised.length === 0) return data.segments;
    return data.segments.filter((seg) =>
      seg.text.toLowerCase().includes(normalised),
    );
  }, [data, query]);

  const handleJump = useCallback(
    (seconds: number) => {
      if (!data) return;
      const url = `${data.canonicalUrl}&t=${Math.floor(seconds)}s`;
      window.open(url, "_blank", "noopener,noreferrer");
    },
    [data],
  );

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-50 sm:text-3xl">
            YT Transcript
          </h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            Paste a YouTube URL. Read, search, copy, and download the transcript.
          </p>
        </div>
        <ThemeToggle />
      </header>

      <UrlForm isLoading={isLoading} onSubmit={handleSubmit} />

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
        >
          <p className="font-medium">
            {humanErrorTitle(error.code)} ({error.code})
          </p>
          <p className="mt-1 opacity-90">{error.message}</p>
        </div>
      )}

      {isLoading && !data && (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
          Fetching transcript…
        </div>
      )}

      {data && (
        <>
          <VideoInfo metadata={data.metadata} canonicalUrl={data.canonicalUrl} />

          <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <TranscriptToolbar
              segments={data.segments}
              visibleSegments={filteredSegments}
              title={data.metadata.title}
              query={query}
              onQueryChange={setQuery}
              matchCount={filteredSegments.length}
            />
            <TranscriptList
              segments={filteredSegments}
              query={query}
              onJump={handleJump}
            />
          </section>
        </>
      )}

      <footer className="mt-auto pt-6 text-center text-xs text-neutral-500 dark:text-neutral-500">
        Built on the{" "}
        <a
          href="https://modelcontextprotocol.io"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-brand hover:underline"
        >
          Model Context Protocol
        </a>
        . No API key required.
      </footer>
    </main>
  );
}

function humanErrorTitle(code: string): string {
  switch (code) {
    case "INVALID_URL":
      return "Invalid URL";
    case "VIDEO_PRIVATE":
      return "Video is private";
    case "VIDEO_UNAVAILABLE":
      return "Video unavailable";
    case "NO_CAPTIONS":
      return "No captions available";
    case "LANGUAGE_UNAVAILABLE":
      return "Language not available";
    case "METADATA_FETCH_FAILED":
      return "Couldn't load video metadata";
    case "TRANSCRIPT_FETCH_FAILED":
      return "Couldn't load transcript";
    case "NETWORK":
      return "Network error";
    default:
      return "Something went wrong";
  }
}
