import type { GameState } from "./game.js";

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

function mix(h: number, v: number): number {
  h ^= v;
  h = Math.imul(h, FNV_PRIME);
  return h >>> 0;
}

function mixBytes(h: number, data: Uint8Array | Int8Array): number {
  for (let i = 0; i < data.length; i++) {
    h = mix(h, data[i] & 0xff);
  }
  return h;
}

/** Stable 32-bit checksum for determinism tests and future rollback. */
export function computeChecksum(state: GameState): number {
  let h = FNV_OFFSET;
  h = mix(h, state.tick);
  h = mix(h, state.rng.mt[0]!);
  h = mix(h, state.rng.index);

  for (const w of state.worms) {
    h = mix(h, w.pos.x);
    h = mix(h, w.pos.y);
    h = mix(h, w.vel.x);
    h = mix(h, w.vel.y);
    h = mix(h, w.aimingAngle);
    h = mix(h, w.health);
    h = mix(h, w.lives);
    h = mix(h, w.controlCur);
    h = mix(h, w.ninjarope.out ? 1 : 0);
    h = mix(h, w.ninjarope.length);
    h = mix(h, w.disconnectCountdown);
    h = mix(h, w.eliminated ? 1 : 0);
  }

  h = mixBytes(h, state.terrain.cells);

  for (const o of state.wobjects) {
    if (!o.active) continue;
    h = mix(h, ftoiObj(o.pos.x));
    h = mix(h, ftoiObj(o.pos.y));
    h = mix(h, ftoiObj(o.vel.x));
    h = mix(h, ftoiObj(o.vel.y));
    h = mix(h, o.weaponId);
    h = mix(h, o.timeLeft);
    h = mix(h, o.curFrame);
  }

  for (const s of state.sobjects) {
    if (!s.active) continue;
    h = mix(h, s.x);
    h = mix(h, s.y);
    h = mix(h, s.timer);
  }

  return h >>> 0;
}

function ftoiObj(v: number): number {
  return v >> 16;
}