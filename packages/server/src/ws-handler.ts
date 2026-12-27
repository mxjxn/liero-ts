import { decodeClientMessage, encodeServerMessage, type ServerMessage } from "@liero/protocol";
import { RoomRegistry, newPlayerId, normalizeRoomCode, type ConnectionSink } from "@liero/lobby";
import type { WebSocket } from "ws";

export interface PlayerSession {
  playerId: string;
  roomCode: string | null;
}

const globalRegistry = new RoomRegistry();

/** Single process-wide room registry (not shared across Vercel instances). */
export function getRoomRegistry(): RoomRegistry {
  return globalRegistry;
}

export function attachLobbyWebSocket(ws: WebSocket, onSession?: (s: PlayerSession) => void): void {
  let playerId = newPlayerId();
  let roomCode: string | null = null;

  const sink: ConnectionSink = {
    get playerId() {
      return playerId;
    },
    set playerId(id: string) {
      playerId = id;
    },
    send(msg: ServerMessage) {
      if (ws.readyState === ws.OPEN) {
        ws.send(encodeServerMessage(msg));
      }
    },
  };

  ws.send(encodeServerMessage({ t: "hello", playerId }));

  ws.on("message", (data) => {
    const raw = typeof data === "string" ? data : data.toString("utf8");
    const msg = decodeClientMessage(raw);
    if (!msg) {
      sink.send({ t: "error", message: "Bad message" });
      return;
    }

    const reg = getRoomRegistry();

    if (msg.t === "create") {
      if (roomCode) return;
      const room = reg.create(sink, msg.name ?? "Host", msg.mode === "ffa" ? "ffa" : "teams");
      roomCode = room.code;
      onSession?.({ playerId, roomCode });
      return;
    }

    if (msg.t === "join" || msg.t === "rejoin") {
      const code = normalizeRoomCode(msg.code ?? "");
      if (!code) {
        sink.send({ t: "error", message: "Missing room code" });
        return;
      }
      if (msg.playerId) playerId = msg.playerId;
      sink.playerId = playerId;
      const existing = reg.get(code);
      const result =
        msg.t === "rejoin" && existing
          ? reg.reconnect(existing, playerId, sink)
          : reg.join(code, sink, msg.name ?? "Guest", msg.playerId);
      if (result === "missing") {
        sink.send({ t: "error", message: "Room not found" });
        return;
      }
      if (result === "full") {
        sink.send({ t: "error", message: "Room is full" });
        return;
      }
      if (result === "started") {
        sink.send({ t: "error", message: "Match in progress; use saved player id to rejoin" });
        return;
      }
      roomCode = code;
      onSession?.({ playerId, roomCode });
      return;
    }

    if (!roomCode) {
      sink.send({ t: "error", message: "Join a room first" });
      return;
    }
    const room = reg.get(roomCode);
    if (!room) {
      sink.send({ t: "error", message: "Room gone" });
      return;
    }
    reg.handleMessage(room, playerId, msg);
  });

  ws.on("close", () => {
    if (!roomCode) return;
    const room = getRoomRegistry().get(roomCode);
    if (room) getRoomRegistry().removeConnection(room, playerId);
  });
}