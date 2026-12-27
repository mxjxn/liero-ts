import {
  INPUT_DELAY_TICKS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  NUM_WEAPON_SLOTS,
  PLAYER_COLORS,
  ROOM_CODE_LENGTH,
  TICK_RATE,
  TICK_WAIT_GRACE,
  type ClientMessage,
  type MatchPlayerConfig,
  type PlayerLobbyState,
  type RoomSnapshot,
  type ServerMessage,
  type TeamMode,
  defaultLoadout,
  validateLoadout,
} from "@liero/protocol";
import { computeMatchResult, createMatch, setPlayerConnected, tick, type GameState } from "@liero/sim";
import { generateRoomCode, normalizeRoomCode } from "./room-code.js";

export interface ConnectionSink {
  get playerId(): string;
  set playerId(id: string);
  send(msg: ServerMessage): void;
}

interface InternalPlayer {
  id: string;
  name: string;
  slot: number;
  ready: boolean;
  loadout: number[];
  sink: ConnectionSink | null;
}

export interface Room {
  code: string;
  hostId: string;
  teamMode: TeamMode;
  maxPlayers: number;
  phase: "lobby" | "match" | "ended";
  players: Map<string, InternalPlayer>;
  /** slot order for match */
  slotOrder: string[];
  matchSeed: number;
  matchState: GameState | null;
  matchTick: number;
  inputBuffer: Map<number, Uint8Array>;
  tickGrace: Map<number, number>;
  winnerSlots: number[];
  winnerTeams: number[];
  tickTimer: ReturnType<typeof setInterval> | null;
}

export class RoomRegistry {
  private rooms = new Map<string, Room>();

  get(code: string): Room | undefined {
    return this.rooms.get(normalizeRoomCode(code));
  }

  create(hostSink: ConnectionSink, name: string, teamMode: TeamMode = "teams"): Room {
    let code: string;
    do {
      code = generateRoomCode(ROOM_CODE_LENGTH);
    } while (this.rooms.has(code));

    const room: Room = {
      code,
      hostId: hostSink.playerId,
      teamMode,
      maxPlayers: MAX_PLAYERS,
      phase: "lobby",
      players: new Map(),
      slotOrder: [],
      matchSeed: 0,
      matchState: null,
      matchTick: 0,
      inputBuffer: new Map(),
      tickGrace: new Map(),
      winnerSlots: [],
      winnerTeams: [],
      tickTimer: null,
    };
    this.rooms.set(code, room);
    this.addPlayer(room, hostSink, name, true);
    return room;
  }

  join(code: string, sink: ConnectionSink, name: string, playerId?: string): Room | "full" | "missing" | "started" {
    const room = this.get(code);
    if (!room) return "missing";
    if (room.phase !== "lobby") {
      if (playerId && room.players.has(playerId)) {
        return this.reconnect(room, playerId, sink);
      }
      return room.phase === "match" ? "started" : "missing";
    }
    if (playerId && room.players.has(playerId)) {
      const p = room.players.get(playerId)!;
      p.sink = sink;
      p.name = sanitizeName(name) || p.name;
      this.broadcastRoom(room);
      return room;
    }
    if (room.players.size >= room.maxPlayers) return "full";
    this.addPlayer(room, sink, name, false);
    return room;
  }

  reconnect(room: Room, playerId: string, sink: ConnectionSink): Room | "started" {
    const p = room.players.get(playerId);
    if (!p || room.phase !== "match" || !room.matchState) return "started";
    p.sink = sink;
    setPlayerConnected(room.matchState, p.slot, true);
    sink.send({
      t: "match",
      seed: room.matchSeed,
      players: buildMatchPlayers(room),
      yourSlot: p.slot,
      tick: room.matchTick,
    });
    this.sendRoomSnapshot(sink, room);
    this.broadcastRoom(room);
    return room;
  }

  removeConnection(room: Room, playerId: string): void {
    const p = room.players.get(playerId);
    if (!p) return;
    p.sink = null;
    if (room.phase === "match" && room.matchState) {
      setPlayerConnected(room.matchState, p.slot, false);
    }
    if (room.phase === "lobby") {
      p.ready = false;
      if (room.hostId === playerId) {
        this.promoteHost(room);
      }
    }
    this.broadcastRoom(room);
    if (room.phase === "lobby" && room.players.size === 0) {
      this.destroy(room);
    }
  }

  handleMessage(room: Room, playerId: string, msg: ClientMessage): void {
    const p = room.players.get(playerId);
    if (!p) return;

    switch (msg.t) {
      case "ready":
        if (room.phase !== "lobby") return;
        p.ready = Boolean(msg.ready);
        this.broadcastRoom(room);
        break;
      case "loadout": {
        if (room.phase !== "lobby" || !msg.weapons) return;
        const err = validateLoadout(msg.weapons);
        if (err) {
          p.sink?.send({ t: "error", message: err });
          return;
        }
        p.loadout = [...msg.weapons];
        this.broadcastRoom(room);
        break;
      }
      case "team_mode":
        if (room.phase !== "lobby" || room.hostId !== playerId || !msg.mode) return;
        if (msg.mode === "ffa" || msg.mode === "teams") room.teamMode = msg.mode;
        this.broadcastRoom(room);
        break;
      case "start":
        if (room.phase !== "lobby" || room.hostId !== playerId) return;
        this.tryStartMatch(room);
        break;
      case "input":
        if (room.phase !== "match" || msg.tick === undefined || msg.byte === undefined) return;
        this.receiveInput(room, p.slot, msg.tick, msg.byte & 0x7f);
        break;
      case "ping":
        p.sink?.send({ t: "pong" });
        break;
    }
  }

  destroy(room: Room): void {
    if (room.tickTimer) clearInterval(room.tickTimer);
    this.rooms.delete(room.code);
  }

  private addPlayer(room: Room, sink: ConnectionSink, name: string, isHost: boolean): void {
    const slot = room.players.size;
    const id = sink.playerId;
    if (isHost) room.hostId = id;
    room.players.set(id, {
      id,
      name: sanitizeName(name) || `Guest${slot + 1}`,
      slot,
      ready: false,
      loadout: defaultLoadout(),
      sink,
    });
    room.slotOrder.push(id);
    this.broadcastRoom(room);
  }

  private promoteHost(room: Room): void {
    const next = room.slotOrder.find((id) => room.players.get(id)?.sink);
    if (next) room.hostId = next;
  }

  private tryStartMatch(room: Room): void {
    const list = [...room.players.values()];
    if (list.length < MIN_PLAYERS) {
      room.players.get(room.hostId)?.sink?.send({ t: "error", message: `Need at least ${MIN_PLAYERS} players` });
      return;
    }
    if (!list.every((p) => p.ready)) {
      room.players.get(room.hostId)?.sink?.send({ t: "error", message: "All players must be ready" });
      return;
    }

    room.matchSeed = (Math.random() * 0xffffffff) >>> 0;
    const players = buildMatchPlayers(room);
    room.matchState = createMatch({
      seed: room.matchSeed,
      players: players.map((p) => ({
        slot: p.slot,
        team: p.team,
        color: p.color,
        loadout: p.loadout,
      })),
    });
    room.phase = "match";
    room.matchTick = 0;
    room.inputBuffer.clear();
    room.tickGrace.clear();
    room.winnerSlots = [];
    room.winnerTeams = [];

    for (const p of list) {
      p.sink?.send({
        t: "match",
        seed: room.matchSeed,
        players,
        yourSlot: p.slot,
        tick: 0,
      });
    }
    this.broadcastRoom(room);
    this.startTickLoop(room);
  }

  private startTickLoop(room: Room): void {
    if (room.tickTimer) clearInterval(room.tickTimer);
    const intervalMs = 1000 / TICK_RATE;
    room.tickTimer = setInterval(() => this.advanceMatchTick(room), intervalMs);
  }

  private receiveInput(room: Room, slot: number, tickIndex: number, byte: number): void {
    if (room.phase !== "match" || !room.matchState) return;
    const minTick = room.matchTick;
    const maxTick = room.matchTick + INPUT_DELAY_TICKS + 8;
    if (tickIndex < minTick || tickIndex > maxTick) return;
    let frame = room.inputBuffer.get(tickIndex);
    if (!frame) {
      frame = new Uint8Array(room.matchState.worms.length);
      room.inputBuffer.set(tickIndex, frame);
    }
    frame[slot] = byte;
  }

  private advanceMatchTick(room: Room): void {
    if (room.phase !== "match" || !room.matchState) return;
    const t = room.matchTick;
    const playerCount = room.matchState.worms.length;
    let frame = room.inputBuffer.get(t);
    if (!frame || frame.length < playerCount) {
      const grace = (room.tickGrace.get(t) ?? 0) + 1;
      room.tickGrace.set(t, grace);
      if (grace < TICK_WAIT_GRACE) return;
      if (!frame) {
        frame = new Uint8Array(playerCount);
        room.inputBuffer.set(t, frame);
      }
    }

    tick(room.matchState, frame);
    const inputs = Array.from(frame);
    this.broadcast(room, { t: "frame", tick: t, inputs });
    room.inputBuffer.delete(t);
    room.tickGrace.delete(t);
    room.matchTick = t + 1;

    const result = computeMatchResult(room.matchState, room.teamMode);
    if (result.finished) {
      room.phase = "ended";
      room.winnerSlots = result.winnerSlots;
      room.winnerTeams = result.winnerTeams;
      if (room.tickTimer) {
        clearInterval(room.tickTimer);
        room.tickTimer = null;
      }
      this.broadcast(room, {
        t: "match_end",
        winnerSlots: result.winnerSlots,
        winnerTeams: result.winnerTeams,
      });
      this.broadcastRoom(room);
    }
  }

  private broadcastRoom(room: Room): void {
    const snap = roomSnapshot(room);
    this.broadcast(room, { t: "room", room: snap });
  }

  sendRoomSnapshot(sink: ConnectionSink, room: Room): void {
    sink.send({ t: "room", room: roomSnapshot(room) });
  }

  private broadcast(room: Room, msg: ServerMessage): void {
    for (const p of room.players.values()) {
      p.sink?.send(msg);
    }
  }
}

function teamForSlot(room: Room, slot: number): number {
  if (room.teamMode === "ffa") return slot;
  return slot % 2;
}

function buildMatchPlayers(room: Room): MatchPlayerConfig[] {
  const ordered = room.slotOrder
    .map((id) => room.players.get(id))
    .filter((p): p is InternalPlayer => Boolean(p))
    .sort((a, b) => a.slot - b.slot);
  return ordered.map((p) => ({
    slot: p.slot,
    team: teamForSlot(room, p.slot),
    color: PLAYER_COLORS[p.slot % PLAYER_COLORS.length]!,
    loadout: p.loadout.length === NUM_WEAPON_SLOTS ? p.loadout : defaultLoadout(),
  }));
}

export function roomSnapshot(room: Room): RoomSnapshot {
  const players: PlayerLobbyState[] = room.slotOrder
    .map((id) => room.players.get(id))
    .filter((p): p is InternalPlayer => Boolean(p))
    .map((p) => ({
      id: p.id,
      name: p.name,
      slot: p.slot,
      team: teamForSlot(room, p.slot),
      ready: p.ready,
      loadout: [...p.loadout],
      isHost: p.id === room.hostId,
      connected: Boolean(p.sink),
    }));

  const snap: RoomSnapshot = {
    code: room.code,
    phase: room.phase,
    teamMode: room.teamMode,
    maxPlayers: room.maxPlayers,
    players,
    hostId: room.hostId,
  };
  if (room.phase !== "lobby") {
    snap.matchSeed = room.matchSeed;
    snap.matchTick = room.matchTick;
  }
  if (room.phase === "ended") {
    snap.winnerSlots = room.winnerSlots;
    snap.winnerTeams = room.winnerTeams;
  }
  return snap;
}

function sanitizeName(name: string | undefined): string {
  const n = (name ?? "").trim().slice(0, 20);
  return n.replace(/[<>&"]/g, "");
}

export function newPlayerId(): string {
  return `p_${Math.random().toString(36).slice(2, 12)}`;
}