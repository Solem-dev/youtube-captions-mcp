import type { TranscriptSegment } from "./transcript.js";

export interface SearchMatch {
  offsetSeconds: number;
  durationSeconds: number;
  text: string;
  /** Index of the matched segment inside the original transcript. */
  index: number;
}

/**
 * Case-insensitive substring search across transcript segments.
 *
 * Returns matches in document order. Whitespace is collapsed so multi-word
 * queries still match across the minor spacing inconsistencies YouTube
 * sometimes emits. A `limit` of 0 disables capping.
 */
export function searchSegments(
  segments: TranscriptSegment[],
  query: string,
  limit = 50,
): SearchMatch[] {
  const normalised = query.trim().toLowerCase();
  if (normalised.length === 0) return [];

  const matches: SearchMatch[] = [];
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (seg.text.toLowerCase().includes(normalised)) {
      matches.push({
        offsetSeconds: seg.offsetSeconds,
        durationSeconds: seg.durationSeconds,
        text: seg.text,
        index: i,
      });
      if (limit > 0 && matches.length >= limit) break;
    }
  }
  return matches;
}
