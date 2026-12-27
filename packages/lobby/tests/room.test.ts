import { describe, expect, it, vi } from "vitest";
import { RoomRegistry } from "../src/room.js";

function sink(id: string) {
  const messages: unknown[] = [];
  let pid = id;
  return {
    get playerId() {
      return pid;
    },
    set playerId(v: string) {
      pid = v;
    },
    messages,
    send(msg: unknown) {
      messages.push(msg);
    },
  };
}

describe("RoomRegistry", () => {
  it("creates room and starts match when all ready", () => {
    const reg = new RoomRegistry();
    const host = sink("h1");
    const room = reg.create(host, "Host");
    expect(room.code).toHaveLength(6);

    const guest = sink("g1");
    const joined = reg.join(room.code, guest, "Guest");
    expect(joined).not.toBe("missing");

    for (const p of [host, guest]) {
      reg.handleMessage(room, p.playerId, { t: "ready", ready: true });
    }
    reg.handleMessage(room, "h1", { t: "start" });

    expect(room.phase).toBe("match");
    const matchMsgs = host.messages.filter((m: { t: string }) => m.t === "match");
    expect(matchMsgs.length).toBeGreaterThan(0);
  });

  it("rejects start with one player", () => {
    const reg = new RoomRegistry();
    const host = sink("h1");
    const room = reg.create(host, "Host");
    reg.handleMessage(room, "h1", { t: "ready", ready: true });
    reg.handleMessage(room, "h1", { t: "start" });
    expect(room.phase).toBe("lobby");
    const err = host.messages.find((m: { t: string }) => m.t === "error");
    expect(err).toBeTruthy();
  });

  it("advances ticks when inputs arrive", async () => {
    vi.useFakeTimers();
    const reg = new RoomRegistry();
    const host = sink("h1");
    const guest = sink("g1");
    const room = reg.create(host, "H");
    reg.join(room.code, guest, "G");
    reg.handleMessage(room, "h1", { t: "ready", ready: true });
    reg.handleMessage(room, "g1", { t: "ready", ready: true });
    reg.handleMessage(room, "h1", { t: "start" });

    guest.messages.length = 0;
    for (let tick = 0; tick < 5; tick++) {
      reg.handleMessage(room, "h1", { t: "input", tick, byte: 0 });
      reg.handleMessage(room, "g1", { t: "input", tick, byte: 0 });
      vi.advanceTimersByTime(15);
    }
    const frames = guest.messages.filter((m: { t: string }) => m.t === "frame");
    expect(frames.length).toBeGreaterThan(0);
    vi.useRealTimers();
  });
});