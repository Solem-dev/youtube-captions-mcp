"use client";

import Image from "next/image";

import { formatTimestamp, type VideoMetadata } from "@/lib/youtube";

interface VideoInfoProps {
  metadata: VideoMetadata;
  canonicalUrl: string;
}

/**
 * Card displaying video thumbnail, title, channel, and duration.
 *
 * We use a plain `<img>` via next/image with `unoptimized` for the YouTube
 * thumbnail to avoid configuring the image loader for external hosts.
 */
export function VideoInfo({ metadata, canonicalUrl }: VideoInfoProps) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 sm:flex-row">
      <a
        href={canonicalUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="relative block aspect-video w-full max-w-sm flex-shrink-0 overflow-hidden rounded-lg bg-neutral-200 dark:bg-neutral-800"
      >
        <Image
          src={metadata.thumbnailUrl}
          alt={`Thumbnail for ${metadata.title}`}
          fill
          sizes="(max-width: 640px) 100vw, 384px"
          className="object-cover"
          unoptimized
        />
      </a>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h2 className="line-clamp-2 text-xl font-semibold text-neutral-900 dark:text-neutral-50">
          <a
            href={canonicalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            {metadata.title}
          </a>
        </h2>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {metadata.channelUrl ? (
            <a
              href={metadata.channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-brand hover:underline"
            >
              {metadata.channel}
            </a>
          ) : (
            metadata.channel
          )}
          {" • "}
          <span>{formatTimestamp(metadata.durationSeconds)}</span>
        </p>
        {metadata.availableLanguages.length > 0 && (
          <p className="text-xs text-neutral-500 dark:text-neutral-500">
            {metadata.availableLanguages.length} caption track
            {metadata.availableLanguages.length === 1 ? "" : "s"} available:{" "}
            {metadata.availableLanguages
              .slice(0, 6)
              .map((l) => l.code)
              .join(", ")}
            {metadata.availableLanguages.length > 6 ? "…" : ""}
          </p>
        )}
        {metadata.description && (
          <p className="line-clamp-3 whitespace-pre-line text-sm text-neutral-700 dark:text-neutral-300">
            {metadata.description}
          </p>
        )}
      </div>
    </section>
  );
}
