# yt-toolkit

Two complementary tools for reading YouTube transcripts without a YouTube
Data API key:

- **`server/`** — [`youtube-captions-mcp`](./server), an
  [MCP](https://modelcontextprotocol.io) server that lets Claude (Claude
  Code, Claude Desktop, Claude.ai) read YouTube transcripts, fetch metadata,
  and search inside captions.
- **`web/`** — a Next.js web UI for pasting a URL, reading the transcript
  with clickable timestamps, searching inside it, and downloading it as
  `.txt` or `.srt`.

Both packages are standalone and share the same small set of native YouTube
helpers (URL parser, oEmbed + watch-page metadata fetcher, InnerTube caption
fetcher) so behaviour stays consistent between the MCP tools and the web UI.

```
yt-toolkit/
├── server/        # MCP server (published as youtube-captions-mcp on npm)
├── web/           # Next.js web UI
└── README.md      # You are here
```

## Quick start

### Give Claude the power to read YouTube videos

**Claude Code:**

```bash
claude mcp add youtube-captions -- npx -y youtube-captions-mcp
```

**Claude Desktop:** add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "youtube-captions": {
      "command": "npx",
      "args": ["-y", "youtube-captions-mcp"]
    }
  }
}
```

Restart the client and ask:

> Summarise https://www.youtube.com/watch?v=qp0HIF3SfI4 in 5 bullet points.

Full setup details (including SSE for Claude.ai custom connectors and the
error-code reference) are in [`server/README.md`](./server/README.md).

### Web UI

```bash
cd web
npm install
npm run dev        # http://localhost:3000
```

The web UI is a standalone Next.js 14 app with the App Router, Tailwind CSS,
and dark mode via `next-themes`. It exposes a single server route at
`POST /api/transcript` which takes `{ url, language? }` and returns video
metadata + transcript segments.

## Features

### MCP server tools

| Tool | Purpose |
| --- | --- |
| `get_transcript` | Full transcript as plain text with `[H:MM:SS]` timestamps |
| `get_video_info` | Title, channel, description, duration, thumbnail, available caption languages |
| `search_transcript` | Substring search inside a transcript, returns matching segments with timestamps |

All three accept either a full YouTube URL (`watch?v=…`, `youtu.be/…`,
`/shorts/…`, `/embed/…`, `/live/…`) or a bare 11-character video ID.

### Web UI

- Paste a YouTube URL → video thumbnail, title, channel, duration
- Full transcript with clickable `[H:MM:SS]` timestamps (open YouTube at
  that moment in a new tab)
- Live search inside the transcript with match highlighting and count
- Copy the full transcript — or just the matching segments — to clipboard
- Download as `.txt` (plain text with timestamps) or `.srt` (subtitles)
- Dark mode, system-preference aware, responsive down to mobile
- Stable error states for invalid URLs, private videos, missing captions,
  or unavailable languages

## How it works (no API key)

The toolkit deliberately avoids the YouTube Data API so nothing needs an API
key or billing account:

- **Metadata** — fetched from the public
  [oEmbed endpoint](https://www.youtube.com/oembed) for title/channel/
  thumbnail, plus a light parse of the watch page HTML to recover duration,
  description, and the list of caption tracks.
- **Transcripts** — fetched directly from YouTube's InnerTube player API
  (the same endpoint the mobile apps use) with an Android client context.
  The caption XML is parsed natively (both srv3 `<p t d>` and classic
  `<text start dur>` formats) with entity decoding and empty-cue filtering.
  No third-party transcript package is involved.

## Error handling

All errors surface with stable codes (`INVALID_URL`, `VIDEO_PRIVATE`,
`VIDEO_UNAVAILABLE`, `NO_CAPTIONS`, `LANGUAGE_UNAVAILABLE`,
`METADATA_FETCH_FAILED`, `TRANSCRIPT_FETCH_FAILED`) so both the MCP tool
output and the web UI can branch on them without pattern-matching on
English messages.

## Development

Each package has its own `package.json` and no cross-package imports. To
work on both at once, open two terminals:

```bash
# Terminal 1
cd server && npm run dev

# Terminal 2
cd web && npm run dev
```

## License

MIT
