#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { createServer } from "./server.js";

/**
 * Stdio entry point for Claude Code and any other MCP client that spawns the
 * server as a child process. Writes only to stderr so stdout stays reserved
 * for MCP framing.
 */
async function main(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write("youtube-captions-mcp ready (stdio)\n");
}

main().catch((err) => {
  process.stderr.write(
    `Fatal error starting youtube-captions-mcp: ${
      err instanceof Error ? err.stack ?? err.message : String(err)
    }\n`,
  );
  process.exit(1);
});
