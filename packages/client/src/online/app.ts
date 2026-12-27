import {
  INPUT_DELAY_TICKS,
  type MatchPlayerConfig,
  type RoomSnapshot,
  type ServerMessage,
  type TeamMode,
} from "@liero/protocol";
import { createMatch, tick, type GameState } from "@liero/sim";
import { createRenderer } from "../render.js";
import { ensureKeyboardListeners, onlineInput } from "../input-local.js";
import { LobbyConnection, storedPlayerId, storePlayerId } from "../net.js";
import { formatMatchHud } from "./match-hud.js";
import { mountLobby, parseJoinFromUrl } from "./lobby-ui.js";

export async function startOnlineApp(
  lobbyRoot: HTMLElement,
  canvas: HTMLCanvasElement,
  hud: HTMLElement,
): Promise<void> {
  const net = new LobbyConnection();
  let playerId = storedPlayerId() ?? "";
  let room: RoomSnapshot | null = null;
  let matchState: GameState | null = null;
  let yourSlot = 0;
  let serverTick = 0;
  let confirmedTick = 0;
  let winners: number[] = [];
  let phase: "lobby" | "match" | "ended" = "lobby";

  const { frame } = createRenderer(canvas);
  canvas.style.display = "none";

  const ui = mountLobby(lobbyRoot, {
    onCreate(name, mode) {
      net.send({ t: "create", name, mode });
    },
    onJoin(code, name) {
      net.send({ t: "join", code, name, playerId: playerId || undefined });
    },
    onReady(ready) {
      net.send({ t: "ready", ready });
    },
    onLoadout(weapons) {
      net.send({ t: "loadout", weapons });
    },
    onTeamMode(mode) {
      net.send({ t: "team_mode", mode });
    },
    onStart() {
      net.send({ t: "start" });
    },
  });

  function applyMatchStart(seed: number, players: MatchPlayerConfig[], slot: number, tickAt: number): void {
    matchState = createMatch({
      seed,
      players: players.map((p) => ({
        slot: p.slot,
        team: p.team,
        color: p.color,
        loadout: p.loadout,
      })),
    });
    yourSlot = slot;
    serverTick = tickAt;
    confirmedTick = 0;
    phase = "match";
    canvas.style.display = "block";
    ensureKeyboardListeners();
  }

  function onServerMessage(msg: ServerMessage): void {
    if (msg.t === "hello" && msg.playerId) {
      playerId = msg.playerId;
      storePlayerId(playerId);
      const joinCode = parseJoinFromUrl();
      if (joinCode) {
        net.send({ t: "join", code: joinCode, name: "Guest", playerId });
      }
      return;
    }
    if (msg.t === "error") {
      ui.showError(msg.message ?? "Error");
      return;
    }
    if (msg.t === "room" && msg.room) {
      room = msg.room;
      phase = msg.room.phase;
      ui.showRoom(msg.room, playerId);
      if (msg.room.phase === "ended") {
        winners = msg.room.winnerSlots ?? [];
      }
      return;
    }
    if (msg.t === "match" && msg.seed !== undefined && msg.players && msg.yourSlot !== undefined) {
      applyMatchStart(msg.seed, msg.players, msg.yourSlot, msg.tick ?? 0);
      return;
    }
    if (msg.t === "frame" && matchState && msg.tick !== undefined && msg.inputs) {
      if (msg.tick === confirmedTick) {
        tick(matchState, new Uint8Array(msg.inputs));
        confirmedTick++;
        serverTick = confirmedTick;
      }
      return;
    }
    if (msg.t === "match_end") {
      phase = "ended";
      winners = msg.winnerSlots ?? [];
    }
  }

  net.onMessage(onServerMessage);

  async function connectWs(): Promise<void> {
    try {
      await net.connect();
    } catch {
      ui.showError("Could not connect to lobby server. Run `npm run dev:lobby` plus `npm run dev`.");
    }
  }

  await connectWs();

  window.addEventListener("online", () => {
    if (phase === "match" && room?.code) {
      void (async () => {
        net.close();
        await net.connect();
        net.send({ t: "rejoin", code: room!.code, name: "Guest", playerId });
      })();
    }
  });

  function pumpInputs(): void {
    if (phase !== "match" || !matchState) return;
    const sendThrough = confirmedTick + INPUT_DELAY_TICKS + 4;
    for (let t = confirmedTick; t <= sendThrough; t++) {
      net.send({ t: "input", tick: t, byte: onlineInput() });
    }
  }

  function renderLoop(): void {
    if (matchState) {
      frame(matchState);
      hud.innerHTML =
        formatMatchHud(matchState, yourSlot, phase === "ended" ? "ended" : "match", winners) +
        '<br/><a href="/">Lobby</a>';
      pumpInputs();
    } else {
      hud.innerHTML = "Join or create a room above. Controls when match starts: WASD, F, Q, E/Space (same as sandbox P1).";
    }
    requestAnimationFrame(renderLoop);
  }
  requestAnimationFrame(renderLoop);
}