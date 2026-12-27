import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { attachLobbyWebSocket } from "./ws-handler.js";

const port = Number(process.env.PORT ?? 8787);

const httpServer = createServer((_req, res) => {
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("Liero lobby WebSocket — connect to ws://localhost:" + port);
});

const wss = new WebSocketServer({ server: httpServer });

wss.on("connection", (ws) => {
  attachLobbyWebSocket(ws);
});

httpServer.listen(port, () => {
  console.log(`Lobby WebSocket server on ws://localhost:${port}`);
});