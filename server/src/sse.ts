#!/usr/bin/env node
import express from "express";
import type { Request, Response } from "express";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";

import { createServer } from "./server.js";

/**
 * Optional SSE entry point for clients like Claude.ai's custom connector UI
 * which consume MCP over HTTP + Server-Sent Events.
 *
 * Each `GET /sse` opens a new SSE stream backed by a fresh McpServer instance.
 * The matching `POST /messages?sessionId=...` forwards JSON-RPC messages from
 * the client into the correct transport.
 */
const app = express();
const port = Number(process.env.PORT ?? 3333);

const transports = new Map<string, SSEServerTransport>();

app.get("/healthz", (_req: Request, res: Response) => {
  res.json({ status: "ok", activeSessions: transports.size });
});

app.get("/sse", async (_req: Request, res: Response) => {
  const transport = new SSEServerTransport("/messages", res);
  transports.set(transport.sessionId, transport);

  res.on("close", () => {
    transports.delete(transport.sessionId);
  });

  const server = createServer();
  await server.connect(transport);
});

app.post("/messages", async (req: Request, res: Response) => {
  const sessionId = req.query.sessionId;
  if (typeof sessionId !== "string") {
    res.status(400).send("Missing sessionId");
    return;
  }
  const transport = transports.get(sessionId);
  if (!transport) {
    res.status(404).send("Unknown session");
    return;
  }
  await transport.handlePostMessage(req, res);
});

app.listen(port, () => {
  process.stderr.write(
    `youtube-captions-mcp ready (SSE) on http://localhost:${port}/sse\n`,
  );
});
