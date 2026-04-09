/**
 * Domain-specific errors surfaced by the YouTube toolkit.
 *
 * Each error carries a stable `code` so downstream tools (MCP server, web UI)
 * can branch on it without pattern-matching on messages.
 */

export type YtErrorCode =
  | "INVALID_URL"
  | "VIDEO_UNAVAILABLE"
  | "VIDEO_PRIVATE"
  | "NO_CAPTIONS"
  | "LANGUAGE_UNAVAILABLE"
  | "METADATA_FETCH_FAILED"
  | "TRANSCRIPT_FETCH_FAILED"
  | "UNKNOWN";

export class YtError extends Error {
  readonly code: YtErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(
    code: YtErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "YtError";
    this.code = code;
    this.details = details;
  }
}

export function formatError(error: unknown): string {
  if (error instanceof YtError) {
    const extra =
      error.details && Object.keys(error.details).length > 0
        ? ` (${JSON.stringify(error.details)})`
        : "";
    return `[${error.code}] ${error.message}${extra}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}
