import { TICK_RATE, WEAPON_TYPES, type GameState } from "@liero/sim";

export function formatMatchHud(
  state: GameState,
  yourSlot: number,
  phase: "match" | "ended",
  winners: number[],
): string {
  const w = state.worms[yourSlot];
  if (!w) return "";
  const weapon = w.weapons[w.currentWeapon];
  const wname = weapon ? (WEAPON_TYPES[weapon.weaponIndex] ?? "?").replace(/_/g, " ") : "?";
  const lines: string[] = [];
  lines.push(
    `<strong>You (${yourSlot + 1})</strong> HP ${w.health}/${w.maxHealth} · lives ${w.lives} · weapon: ${wname}`,
  );
  if (!w.connected && !w.eliminated && w.disconnectCountdown > 0) {
    const sec = (w.disconnectCountdown / TICK_RATE).toFixed(1);
    lines.push(`<span style="color:#f66">Disconnected — reconnect within ${sec}s</span>`);
  } else {
    const disc = state.worms.filter((x) => !x.connected && !x.eliminated && x.disconnectCountdown > 0);
    for (const d of disc) {
      const sec = (d.disconnectCountdown / TICK_RATE).toFixed(1);
      lines.push(`Player ${d.slot + 1} disconnected (${sec}s)`);
    }
  }
  if (!w.visible && w.lives > 0 && w.killedTimer > 0) {
    lines.push(`Respawning…`);
  }
  lines.push(`tick ${state.tick}`);
  if (phase === "ended") {
    lines.push(`<strong>Match over</strong> — winners: ${winners.map((s) => s + 1).join(", ") || "none"}`);
  }
  return lines.join("<br/>");
}
