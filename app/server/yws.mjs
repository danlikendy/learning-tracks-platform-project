#!/usr/bin/env node
/**
 * Standalone y-websocket server for collaborative notes.
 * Runs alongside Next.js (default port 1234). Keeps documents in memory;
 * durable storage is done via REST (PUT /api/notes/[topicId]) from the client.
 */
import http from 'node:http'

import { WebSocketServer } from 'ws'
import { setupWSConnection } from 'y-websocket/bin/utils'

const PORT = Number(process.env.YWS_PORT || 1234)
const HOST = process.env.YWS_HOST || '0.0.0.0'

const server = http.createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
  res.end('Tracks collaboration server is running.\n')
})

const wss = new WebSocketServer({ server })

wss.on('connection', (conn, req) => {
  setupWSConnection(conn, req, { gc: true })
})

server.listen(PORT, HOST, () => {
  console.log(`[yws] collaboration server listening on ws://${HOST}:${PORT}`)
})

process.on('SIGINT', () => {
  console.log('[yws] shutting down')
  wss.close(() => server.close(() => process.exit(0)))
})
