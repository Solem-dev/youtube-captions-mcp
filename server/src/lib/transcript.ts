import { YtError } from "./errors.js";

/**
 * A single transcript segment. `offsetSeconds` is the start time of the cue in
 * seconds and `durationSeconds` is its length. Text is decoded from the XML
 * entities YouTube returns.
 */
export interface TranscriptSegment {
  text: string;
  offsetSeconds: number;
  durationSeconds: number;
}

export interface TranscriptResult {
  videoId: string;
  language?: string;
  segments: TranscriptSegment[];
}

/**
 * We call YouTube's internal "InnerTube" player endpoint with an Android
 * client context. The baseUrls handed back by the public watch page return
 * an empty body for anonymous requests, but the InnerTube response gives us
 * signed baseUrls that actually serve caption XML.
 */
const INNERTUBE_URL =
  "https://www.youtube.com/youtubei/v1/player?prettyPrint=false";
const INNERTUBE_CLIENT_VERSION = "20.10.38";
const INNERTUBE_CONTEXT = {
  client: {
    clientName: "ANDROID",
    clientVersion: INNERTUBE_CLIENT_VERSION,
  },
} as const;
const INNERTUBE_USER_AGENT = `com.google.android.youtube/${INNERTUBE_CLIENT_VERSION} (Linux; U; Android 14)`;
const CAPTION_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

interface CaptionTrack {
  baseUrl?: string;
  languageCode?: string;
  kind?: string;
  name?: { simpleText?: string; runs?: Array<{ text?: string }> };
}

interface PlayerResponse {
  playabilityStatus?: { status?: string; reason?: string };
  captions?: {
    playerCaptionsTracklistRenderer?: {
      captionTracks?: CaptionTrack[];
    };
  };
}

/**
 * Recursively decode entity-encoded strings. YouTube sometimes double-encodes
 * apostrophes (`&amp;#39;` → `&#39;` → `'`), so we keep unescaping until a
 * pass produces no change.
 */
function decodeEntities(input: string): string {
  const named: Record<string, string> = {
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&apos;": "'",
    "&nbsp;": " ",
  };
  let out = input;
  for (let i = 0; i < 3; i += 1) {
    const before = out;
    out = out.replace(/&(#\d+|#x[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity) => {
      if (entity.startsWith("#x") || entity.startsWith("#X")) {
        return String.fromCodePoint(parseInt(entity.slice(2), 16));
      }
      if (entity.startsWith("#")) {
        return String.fromCodePoint(parseInt(entity.slice(1), 10));
      }
      return named[match] ?? match;
    });
    if (out === before) break;
  }
  return out;
}

/**
 * POST to YouTube's InnerTube player endpoint as an Android client. Returns
 * a player response with signed caption track baseUrls that actually work.
 *
 * This is the same approach the `youtube-transcript` npm package uses
 * internally; we inline it here so we don't carry a broken ESM dependency.
 */
async function fetchPlayerResponse(videoId: string): Promise<PlayerResponse> {
  let res: Response;
  try {
    res = await fetch(INNERTUBE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": INNERTUBE_USER_AGENT,
      },
      body: JSON.stringify({ context: INNERTUBE_CONTEXT, videoId }),
    });
  } catch (err) {
    throw new YtError(
      "TRANSCRIPT_FETCH_FAILED",
      `Network error calling InnerTube: ${err instanceof Error ? err.message : String(err)}`,
      { videoId },
    );
  }
  if (!res.ok) {
    throw new YtError(
      "TRANSCRIPT_FETCH_FAILED",
      `InnerTube returned HTTP ${res.status}`,
      { videoId, status: res.status },
    );
  }

  let player: PlayerResponse;
  try {
    player = (await res.json()) as PlayerResponse;
  } catch (err) {
    throw new YtError(
      "TRANSCRIPT_FETCH_FAILED",
      `InnerTube response was not valid JSON: ${err instanceof Error ? err.message : String(err)}`,
      { videoId },
    );
  }

  const status = player.playabilityStatus?.status;
  if (status && ["LOGIN_REQUIRED", "UNPLAYABLE"].includes(status)) {
    const reason = player.playabilityStatus?.reason ?? "Video is unavailable";
    if (/private/i.test(reason)) {
      throw new YtError("VIDEO_PRIVATE", reason, { videoId });
    }
    throw new YtError("VIDEO_UNAVAILABLE", reason, { videoId });
  }

  return player;
}

/**
 * Pick the best caption track for the requested language.
 *
 * Preference order:
 * 1. Exact language match (e.g. `en` matches `en`)
 * 2. Prefix match (e.g. `en` matches `en-GB`)
 * 3. First non-auto-generated track
 * 4. First track of any kind
 */
function pickTrack(
  tracks: CaptionTrack[],
  language: string | undefined,
): CaptionTrack {
  if (tracks.length === 0) {
    throw new YtError("NO_CAPTIONS", "This video does not have captions");
  }
  if (language) {
    const exact = tracks.find((t) => t.languageCode === language);
    if (exact) return exact;
    const prefix = tracks.find(
      (t) => t.languageCode?.startsWith(`${language}-`) ?? false,
    );
    if (prefix) return prefix;
    throw new YtError(
      "LANGUAGE_UNAVAILABLE",
      `Requested language not available: ${language}`,
      {
        language,
        available: tracks.map((t) => t.languageCode ?? "?"),
      },
    );
  }
  return tracks.find((t) => t.kind !== "asr") ?? tracks[0]!;
}

/**
 * Parse the caption XML YouTube returns. Supports both the classic format
 * (`<text start="…" dur="…">`) and the newer srv3 format (`<p t="…" d="…">`).
 * Milliseconds in srv3 are converted to seconds for consistency.
 */
function parseCaptionXml(xml: string): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];

  // srv3 format: <p t="<ms>" d="<ms>">text</p>
  const srv3Pattern = /<p\s+t="(\d+)"\s+d="(\d+)"[^>]*>([\s\S]*?)<\/p>/g;
  let match: RegExpExecArray | null;
  while ((match = srv3Pattern.exec(xml)) !== null) {
    const offsetMs = parseInt(match[1]!, 10);
    const durationMs = parseInt(match[2]!, 10);
    const inner = match[3]!;
    // srv3 wraps words in <s> tags; if present, concatenate their text.
    let text = "";
    const wordPattern = /<s[^>]*>([^<]*)<\/s>/g;
    let wordMatch: RegExpExecArray | null;
    while ((wordMatch = wordPattern.exec(inner)) !== null) {
      text += wordMatch[1];
    }
    if (text.length === 0) {
      text = inner.replace(/<[^>]+>/g, "");
    }
    const clean = decodeEntities(text.replace(/\s+/g, " ").trim());
    if (clean.length > 0) {
      segments.push({
        text: clean,
        offsetSeconds: offsetMs / 1000,
        durationSeconds: durationMs / 1000,
      });
    }
  }
  if (segments.length > 0) return segments;

  // Classic format: <text start="<s>" dur="<s>">text</text>
  const classicPattern =
    /<text\s+start="([\d.]+)"\s+dur="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g;
  while ((match = classicPattern.exec(xml)) !== null) {
    const offset = parseFloat(match[1]!);
    const duration = parseFloat(match[2]!);
    const clean = decodeEntities(
      match[3]!.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(),
    );
    if (clean.length > 0) {
      segments.push({
        text: clean,
        offsetSeconds: offset,
        durationSeconds: duration,
      });
    }
  }
  return segments;
}

/**
 * Fetch and parse the transcript for a video, optionally in a specific
 * language. Pure native implementation — no third-party transcript library
 * — that reuses the same `ytInitialPlayerResponse` scrape used for metadata.
 */
export async function fetchTranscript(
  videoId: string,
  language?: string,
): Promise<TranscriptResult> {
  const player = await fetchPlayerResponse(videoId);
  const tracks =
    player.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
  const track = pickTrack(tracks, language);

  if (!track.baseUrl) {
    throw new YtError("NO_CAPTIONS", "Caption track has no baseUrl", {
      videoId,
    });
  }

  let xmlRes: Response;
  try {
    xmlRes = await fetch(track.baseUrl, {
      headers: { "User-Agent": CAPTION_USER_AGENT },
    });
  } catch (err) {
    throw new YtError(
      "TRANSCRIPT_FETCH_FAILED",
      `Network error fetching caption XML: ${err instanceof Error ? err.message : String(err)}`,
      { videoId },
    );
  }
  if (!xmlRes.ok) {
    throw new YtError(
      "TRANSCRIPT_FETCH_FAILED",
      `Caption XML fetch returned HTTP ${xmlRes.status}`,
      { videoId, status: xmlRes.status },
    );
  }
  const xml = await xmlRes.text();
  const segments = parseCaptionXml(xml);
  if (segments.length === 0) {
    throw new YtError("NO_CAPTIONS", "Transcript XML produced no segments", {
      videoId,
    });
  }
  return {
    videoId,
    language: track.languageCode,
    segments,
  };
}

/**
 * Format an offset in seconds as `H:MM:SS` or `M:SS` for display.
 */
export function formatTimestamp(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/**
 * Render transcript segments as plain text with leading `[timestamp]` markers.
 */
export function segmentsToText(segments: TranscriptSegment[]): string {
  return segments
    .map((seg) => `[${formatTimestamp(seg.offsetSeconds)}] ${seg.text}`)
    .join("\n");
}

/**
 * Render transcript segments as a valid SRT subtitle file.
 */
export function segmentsToSrt(segments: TranscriptSegment[]): string {
  const toSrtTime = (seconds: number) => {
    const ms = Math.max(0, Math.round(seconds * 1000));
    const h = Math.floor(ms / 3_600_000);
    const m = Math.floor((ms % 3_600_000) / 60_000);
    const s = Math.floor((ms % 60_000) / 1000);
    const milli = ms % 1000;
    const pad = (n: number, w = 2) => n.toString().padStart(w, "0");
    return `${pad(h)}:${pad(m)}:${pad(s)},${pad(milli, 3)}`;
  };
  return segments
    .map((seg, index) => {
      const start = toSrtTime(seg.offsetSeconds);
      const end = toSrtTime(seg.offsetSeconds + seg.durationSeconds);
      return `${index + 1}\n${start} --> ${end}\n${seg.text}\n`;
    })
    .join("\n");
}
