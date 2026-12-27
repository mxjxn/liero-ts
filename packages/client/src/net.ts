import {
  decodeServerMessage,
  encodeClientMessage,
  type ClientMessage,
  type ServerMessage,
} from "@liero/protocol";

export type NetListener = (msg: ServerMessage) => void;

export function wsUrl(): string {
  const override = import.meta.env.VITE_WS_URL as string | undefined;
  if (override) return override;
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${location.host}/api/ws`;
}

export class LobbyConnection {
  private ws: WebSocket | null = null;
  private listeners = new Set<NetListener>();

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl());
      this.ws = ws;
      ws.addEventListener("open", () => resolve());
      ws.addEventListener("error", () => reject(new Error("WebSocket failed")));
      ws.addEventListener("message", (ev) => {
        const msg = decodeServerMessage(String(ev.data));
        if (msg) {
          for (const l of this.listeners) l(msg);
        }
      });
    });
  }

  onMessage(fn: NetListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  send(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(encodeClientMessage(msg));
    }
  }

  close(): void {
    this.ws?.close();
    this.ws = null;
  }
}

const PLAYER_KEY = "liero_player_id";

export function storedPlayerId(): string | null {
  return localStorage.getItem(PLAYER_KEY);
}

export function storePlayerId(id: string): void {
  localStorage.setItem(PLAYER_KEY, id);
}