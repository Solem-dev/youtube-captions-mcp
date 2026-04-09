import { YtError } from "./errors.js";

const VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Extract an 11-character YouTube video ID from either a raw ID or any of the
 * common URL formats (watch, youtu.be, shorts, embed, live).
 *
 * Throws {@link YtError} with code `INVALID_URL` when nothing usable is found.
 */
export function extractVideoId(input: string): string {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    throw new YtError("INVALID_URL", "Empty video URL or ID");
  }

  // Already a bare ID
  if (VIDEO_ID_PATTERN.test(trimmed)) {
    return trimmed;
  }

  let url: URL;
  try {
    url = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
  } catch {
    throw new YtError("INVALID_URL", `Not a valid URL or video ID: ${input}`);
  }

  const host = url.hostname.replace(/^www\./, "");

  // https://youtu.be/<id>
  if (host === "youtu.be") {
    const id = url.pathname.slice(1).split("/")[0];
    if (VIDEO_ID_PATTERN.test(id)) return id;
  }

  if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
    // https://youtube.com/watch?v=<id>
    const v = url.searchParams.get("v");
    if (v && VIDEO_ID_PATTERN.test(v)) return v;

    // https://youtube.com/shorts/<id>, /embed/<id>, /live/<id>, /v/<id>
    const parts = url.pathname.split("/").filter(Boolean);
    for (const prefix of ["shorts", "embed", "live", "v"]) {
      const idx = parts.indexOf(prefix);
      if (idx !== -1 && parts[idx + 1] && VIDEO_ID_PATTERN.test(parts[idx + 1])) {
        return parts[idx + 1];
      }
    }
  }

  throw new YtError("INVALID_URL", `Could not extract video ID from: ${input}`);
}

/**
 * Build a canonical watch URL for a given video ID.
 */
export function canonicalUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}
