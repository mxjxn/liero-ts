import { NUM_WEAPON_SLOTS, TICK_RATE } from "@liero/sim";

export { TICK_RATE, NUM_WEAPON_SLOTS };

export const INPUT_DELAY_TICKS = 2;
export const MAX_PLAYERS = 8;
export const MIN_PLAYERS = 2;
export const ROOM_CODE_LENGTH = 6;
export const TICK_WAIT_GRACE = 3;

export type TeamMode = "ffa" | "teams";

export interface PlayerLobbyState {
  id: string;
  name: string;
  slot: number;
  team: number;
  ready: boolean;
  loadout: number[];
  isHost: boolean;
  connected: boolean;
}

export interface RoomSnapshot {
  code: string;
  phase: "lobby" | "match" | "ended";
  teamMode: TeamMode;
  maxPlayers: number;
  players: PlayerLobbyState[];
  hostId: string;
  matchSeed?: number;
  matchTick?: number;
  winnerSlots?: number[];
  winnerTeams?: number[];
}

export interface MatchPlayerConfig {
  slot: number;
  team: number;
  color: number;
  loadout: number[];
}

export interface ClientMessage {
  t:
    | "create"
    | "join"
    | "ready"
    | "loadout"
    | "team_mode"
    | "start"
    | "input"
    | "rejoin"
    | "ping";
  name?: string;
  code?: string;
  playerId?: string;
  ready?: boolean;
  weapons?: number[];
  mode?: TeamMode;
  tick?: number;
  byte?: number;
}

export interface ServerMessage {
  t: "hello" | "room" | "match" | "frame" | "match_end" | "error" | "pong";
  playerId?: string;
  room?: RoomSnapshot;
  seed?: number;
  players?: MatchPlayerConfig[];
  yourSlot?: number;
  tick?: number;
  inputs?: number[];
  message?: string;
  winnerSlots?: number[];
  winnerTeams?: number[];
}

export const PLAYER_COLORS = [
  0xe74c3c, 0x3498db, 0x2ecc71, 0xf39c12, 0x9b59b6, 0x1abc9c, 0xe67e22, 0xecf0f1,
];