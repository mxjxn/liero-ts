import {
  NUM_WEAPON_SLOTS,
  type RoomSnapshot,
  type TeamMode,
  validateLoadout,
} from "@liero/protocol";
import { WEAPON_TYPES } from "@liero/sim";

export interface LobbyUiCallbacks {
  onCreate(name: string, mode: TeamMode): void;
  onJoin(code: string, name: string): void;
  onReady(ready: boolean): void;
  onLoadout(weapons: number[]): void;
  onTeamMode(mode: TeamMode): void;
  onStart(): void;
}

export function mountLobby(root: HTMLElement, cbs: LobbyUiCallbacks): {
  showRoom(room: RoomSnapshot, playerId: string): void;
  showError(msg: string): void;
  getSelectedLoadout(): number[];
} {
  root.innerHTML = "";

  const selected = new Set<number>([0, 1, 2, 3, 4]);

  function renderWeaponPicker(enabled: boolean): string {
    const buttons = WEAPON_TYPES.map((name, i) => {
      const on = selected.has(i);
      const dis = enabled && selected.size >= NUM_WEAPON_SLOTS && !on ? "disabled" : "";
      return `<button type="button" class="wpn${on ? " on" : ""}" data-wid="${i}" ${dis}>${name}</button>`;
    }).join("");
    return `<div class="weapons">${buttons}</div><p class="hint">Pick ${NUM_WEAPON_SLOTS} weapons (${selected.size}/${NUM_WEAPON_SLOTS})</p>`;
  }

  let view: "home" | "room" = "home";
  let currentRoom: RoomSnapshot | null = null;
  let currentPlayerId = "";

  function paint(): void {
    if (view === "home") {
      root.innerHTML = `
        <div class="panel">
          <h2>Online lobby</h2>
          <label>Name <input id="name" maxlength="20" placeholder="Guest" /></label>
          <label>Mode
            <select id="mode">
              <option value="teams">Teams (2 sides)</option>
              <option value="ffa">Free-for-all</option>
            </select>
          </label>
          <button id="create" type="button">Create room</button>
          <hr/>
          <label>Room code <input id="code" maxlength="8" placeholder="ABC123" /></label>
          <button id="join" type="button">Join</button>
          <p id="err" class="err"></p>
          <p><a href="/sandbox.html">Local 2-player sandbox →</a></p>
        </div>`;
      root.querySelector("#create")!.addEventListener("click", () => {
        const name = (root.querySelector("#name") as HTMLInputElement).value;
        const mode = (root.querySelector("#mode") as HTMLSelectElement).value as TeamMode;
        cbs.onCreate(name, mode);
      });
      root.querySelector("#join")!.addEventListener("click", () => {
        const name = (root.querySelector("#name") as HTMLInputElement).value;
        const code = (root.querySelector("#code") as HTMLInputElement).value;
        cbs.onJoin(code, name);
      });
      return;
    }

    const room = currentRoom!;
    const me = room.players.find((p) => p.id === currentPlayerId);
    const isHost = me?.isHost ?? false;
    const inLobby = room.phase === "lobby";
    const invite = `${location.origin}${location.pathname}?join=${room.code}`;
    root.innerHTML = `
      <div class="panel wide">
        <h2>Room <code>${room.code}</code> · ${room.phase}</h2>
        <p class="invite">Invite: <a href="${invite}">${invite}</a></p>
        <ul class="players">
          ${room.players
            .map(
              (p) =>
                `<li>${p.name}${p.isHost ? " (host)" : ""} · slot ${p.slot + 1} · team ${p.team} · ${p.ready ? "ready" : "not ready"} · ${p.connected ? "online" : "away"}</li>`,
            )
            .join("")}
        </ul>
        ${inLobby ? renderWeaponPicker(true) : ""}
        ${inLobby && isHost ? `<label>Team mode <select id="tmode"><option value="teams" ${room.teamMode === "teams" ? "selected" : ""}>teams</option><option value="ffa" ${room.teamMode === "ffa" ? "selected" : ""}>ffa</option></select></label>` : `<p>Mode: ${room.teamMode}</p>`}
        ${inLobby ? `<label><input type="checkbox" id="ready" ${me?.ready ? "checked" : ""}/> Ready</label>` : ""}
        ${inLobby && isHost ? `<button id="start" type="button">Start match</button>` : ""}
        ${room.phase === "ended" ? `<p>Winners: ${(room.winnerSlots ?? []).map((s) => s + 1).join(", ")}</p>` : ""}
        <p id="err" class="err"></p>
      </div>`;

    if (inLobby) {
      root.querySelectorAll(".wpn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = Number((btn as HTMLElement).dataset.wid);
          if (selected.has(id)) selected.delete(id);
          else if (selected.size < NUM_WEAPON_SLOTS) selected.add(id);
          const loadout = [...selected].sort((a, b) => a - b);
          const err = validateLoadout(loadout);
          if (!err) cbs.onLoadout(loadout);
          paint();
        });
      });
      root.querySelector("#ready")?.addEventListener("change", (e) => {
        cbs.onReady((e.target as HTMLInputElement).checked);
      });
      root.querySelector("#tmode")?.addEventListener("change", (e) => {
        cbs.onTeamMode((e.target as HTMLSelectElement).value as TeamMode);
      });
      root.querySelector("#start")?.addEventListener("click", () => cbs.onStart());
    }
  }

  paint();

  return {
    showRoom(room: RoomSnapshot, playerId: string) {
      view = "room";
      currentRoom = room;
      currentPlayerId = playerId;
      paint();
    },
    showError(msg: string) {
      const el = root.querySelector("#err");
      if (el) el.textContent = msg;
    },
    getSelectedLoadout(): number[] {
      return [...selected].sort((a, b) => a - b);
    },
  };
}

export function parseJoinFromUrl(): string | null {
  const q = new URLSearchParams(location.search);
  const code = q.get("join");
  return code ? code.trim() : null;
}