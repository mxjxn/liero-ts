import type { ClientMessage, ServerMessage } from "./types.js";

export function encodeServerMessage(msg: ServerMessage): string {
  return JSON.stringify(msg);
}

export function encodeClientMessage(msg: ClientMessage): string {
  return JSON.stringify(msg);
}

export function decodeClientMessage(raw: string): ClientMessage | null {
  try {
    const v = JSON.parse(raw) as ClientMessage;
    if (!v || typeof v.t !== "string") return null;
    return v;
  } catch {
    return null;
  }
}

export function decodeServerMessage(raw: string): ServerMessage | null {
  try {
    const v = JSON.parse(raw) as ServerMessage;
    if (!v || typeof v.t !== "string") return null;
    return v;
  } catch {
    return null;
  }
}