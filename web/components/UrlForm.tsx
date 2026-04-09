"use client";

import { useState, type FormEvent } from "react";

interface UrlFormProps {
  initialUrl?: string;
  isLoading: boolean;
  onSubmit: (url: string) => void;
}

/**
 * Controlled URL input + submit button. Delegates fetching to the parent so
 * results can be shared across sibling components (video info, transcript).
 */
export function UrlForm({ initialUrl = "", isLoading, onSubmit }: UrlFormProps) {
  const [value, setValue] = useState(initialUrl);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (trimmed.length === 0 || isLoading) return;
    onSubmit(trimmed);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 sm:flex-row"
      role="search"
    >
      <label htmlFor="yt-url" className="sr-only">
        YouTube URL or video ID
      </label>
      <input
        id="yt-url"
        name="url"
        type="text"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        placeholder="Paste a YouTube URL or video ID (e.g. https://youtu.be/dQw4w9WgXcQ)"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="w-full flex-1 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-base text-neutral-900 shadow-sm transition placeholder:text-neutral-400 focus:border-brand focus:outline-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:placeholder:text-neutral-500"
      />
      <button
        type="submit"
        disabled={isLoading || value.trim().length === 0}
        className="inline-flex items-center justify-center rounded-lg bg-brand px-5 py-3 text-base font-medium text-white shadow-sm transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading ? "Loading…" : "Fetch transcript"}
      </button>
    </form>
  );
}
