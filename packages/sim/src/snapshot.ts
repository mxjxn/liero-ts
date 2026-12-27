import type { GameState } from "./game.js";
import { cloneRng, deserializeRng, serializeRng } from "./rng.js";
import type { WormState } from "./worm.js";
import type { WObject, SObject } from "./objects.js";

export interface SerializedWorm {
  data: Float64Array;
  weapons: Int32Array;
  loadout: Int32Array;
  reacts: Int8Array;
  rope: Float64Array;
  flags: Uint8Array;
}

export interface GameSnapshot {
  tick: number;
  rng: Int32Array;
  terrain: Uint8Array;
  worms: SerializedWorm[];
  wobjects: WObject[];
  sobjects: SObject[];
}

const WORM_FLOATS = 6;
const ROPE_FLOATS = 6;

function serializeWorm(w: WormState): SerializedWorm {
  const data = new Float64Array(WORM_FLOATS);
  data[0] = w.pos.x;
  data[1] = w.pos.y;
  data[2] = w.vel.x;
  data[3] = w.vel.y;
  data[4] = w.aimingAngle;
  data[5] = w.aimingSpeed;

  const weapons = new Int32Array(w.weapons.length * 4);
  for (let i = 0; i < w.weapons.length; i++) {
    const ws = w.weapons[i];
    const o = i * 4;
    weapons[o] = ws.weaponIndex;
    weapons[o + 1] = ws.ammo;
    weapons[o + 2] = ws.delayLeft;
    weapons[o + 3] = ws.loadingLeft;
  }

  const rope = new Float64Array(ROPE_FLOATS);
  const nr = w.ninjarope;
  rope[0] = nr.pos.x;
  rope[1] = nr.pos.y;
  rope[2] = nr.vel.x;
  rope[3] = nr.vel.y;
  rope[4] = nr.length;
  rope[5] = nr.curLen;

  const flags = new Uint8Array(16);
  flags[0] = w.direction;
  flags[1] = w.health;
  flags[2] = w.lives;
  flags[3] = w.kills;
  flags[4] = w.currentWeapon;
  flags[5] = w.controlCur;
  flags[6] = w.controlPrev;
  flags[7] = w.visible ? 1 : 0;
  flags[8] = w.connected ? 1 : 0;
  flags[9] = w.eliminated ? 1 : 0;
  flags[10] = w.disconnectCountdown & 0xff;
  flags[11] = (w.disconnectCountdown >> 8) & 0xff;
  flags[12] = nr.out ? 1 : 0;
  flags[13] = nr.attached ? 1 : 0;
  flags[14] = nr.anchorSlot & 0xff;
  flags[15] = w.currentFrame & 0xff;

  return {
    data,
    weapons,
    loadout: new Int32Array(w.loadout),
    reacts: new Int8Array(w.reacts),
    rope,
    flags,
  };
}

function deserializeWorm(s: SerializedWorm, target: WormState): void {
  target.pos.x = s.data[0];
  target.pos.y = s.data[1];
  target.vel.x = s.data[2];
  target.vel.y = s.data[3];
  target.aimingAngle = s.data[4];
  target.aimingSpeed = s.data[5];

  const slots = s.weapons.length / 4;
  for (let i = 0; i < slots; i++) {
    const o = i * 4;
    target.weapons[i].weaponIndex = s.weapons[o];
    target.weapons[i].ammo = s.weapons[o + 1];
    target.weapons[i].delayLeft = s.weapons[o + 2];
    target.weapons[i].loadingLeft = s.weapons[o + 3];
  }
  target.loadout = Array.from(s.loadout) as WormState["loadout"];

  const nr = target.ninjarope;
  nr.pos.x = s.rope[0];
  nr.pos.y = s.rope[1];
  nr.vel.x = s.rope[2];
  nr.vel.y = s.rope[3];
  nr.length = s.rope[4];
  nr.curLen = s.rope[5];

  target.direction = s.flags[0];
  target.health = s.flags[1];
  target.lives = s.flags[2];
  target.kills = s.flags[3];
  target.currentWeapon = s.flags[4];
  target.controlCur = s.flags[5];
  target.controlPrev = s.flags[6];
  target.visible = s.flags[7] === 1;
  target.connected = s.flags[8] === 1;
  target.eliminated = s.flags[9] === 1;
  target.disconnectCountdown = s.flags[10] | (s.flags[11] << 8);
  nr.out = s.flags[12] === 1;
  nr.attached = s.flags[13] === 1;
  nr.anchorSlot = s.flags[14];
  target.currentFrame = s.flags[15] ?? 0;
  target.reacts.set(s.reacts);
}

export function saveSnapshot(state: GameState): GameSnapshot {
  return {
    tick: state.tick,
    rng: serializeRng(state.rng),
    terrain: state.terrain.cloneCells(),
    worms: state.worms.map(serializeWorm),
    wobjects: structuredClone(state.wobjects),
    sobjects: structuredClone(state.sobjects),
  };
}

export function loadSnapshot(state: GameState, snap: GameSnapshot): void {
  state.tick = snap.tick;
  state.rng = deserializeRng(snap.rng);
  state.terrain.copyFrom(snap.terrain);
  for (let i = 0; i < state.worms.length; i++) {
    deserializeWorm(snap.worms[i], state.worms[i]);
  }
  state.wobjects = structuredClone(snap.wobjects);
  state.sobjects = structuredClone(snap.sobjects);
}

export function cloneGameState(state: GameState): GameState {
  const snap = saveSnapshot(state);
  const copy: GameState = {
    ...state,
    rng: cloneRng(state.rng),
    terrain: state.terrain,
    worms: state.worms,
    wobjects: [],
    sobjects: [],
  };
  loadSnapshot(copy, snap);
  return copy;
}