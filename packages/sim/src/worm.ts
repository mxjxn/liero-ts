import { C } from "./constants.js";
import type { Fixed, FixedVec2 } from "./fixed.js";
import { absFixed, ftoi, fvec, itof } from "./fixed.js";
import { edgePressed, inputBit } from "./input.js";
import type { WeaponDef } from "./weapons.js";
import type { Terrain } from "./terrain.js";

export interface NinjaRope {
  out: boolean;
  attached: boolean;
  anchorSlot: number;
  pos: FixedVec2;
  vel: FixedVec2;
  length: number;
  curLen: number;
}

export interface WormWeaponSlot {
  weaponIndex: number;
  ammo: number;
  delayLeft: number;
  loadingLeft: number;
}

export interface WormState {
  slot: number;
  team: number;
  connected: boolean;
  disconnectCountdown: number;
  eliminated: boolean;

  pos: FixedVec2;
  vel: FixedVec2;
  aimingAngle: Fixed;
  aimingSpeed: Fixed;
  direction: number;
  health: number;
  maxHealth: number;
  lives: number;
  kills: number;

  visible: boolean;
  ready: boolean;
  movable: boolean;
  animate: boolean;
  ableToJump: boolean;
  ableToDig: boolean;
  keyChangePressed: boolean;

  currentWeapon: number;
  currentFrame: number;
  weapons: WormWeaponSlot[];
  loadout: number[];

  controlCur: number;
  controlPrev: number;

  reacts: Int8Array;
  ninjarope: NinjaRope;
  killedTimer: number;

  color: number;
}

export function createWorm(slot: number, team: number, color: number, loadout: number[]): WormState {
  const weapons: WormWeaponSlot[] = loadout.map((wid) => ({
    weaponIndex: wid,
    ammo: 0,
    delayLeft: 0,
    loadingLeft: 0,
  }));
  return {
    slot,
    team,
    connected: true,
    disconnectCountdown: 0,
    eliminated: false,
    pos: fvec(itof(100 + slot * 40), itof(80)),
    vel: fvec(0, 0),
    aimingAngle: itof(96),
    aimingSpeed: 0,
    direction: 1,
    health: 100,
    maxHealth: 100,
    lives: 3,
    kills: 0,
    visible: true,
    ready: true,
    movable: true,
    animate: false,
    ableToJump: true,
    ableToDig: true,
    keyChangePressed: false,
    currentWeapon: 0,
    currentFrame: 0,
    weapons,
    loadout: [...loadout],
    controlCur: 0,
    controlPrev: 0,
    reacts: new Int8Array(4),
    ninjarope: {
      out: false,
      attached: false,
      anchorSlot: -1,
      pos: fvec(0, 0),
      vel: fvec(0, 0),
      length: C.NRInitialLength,
      curLen: 0,
    },
    killedTimer: 0,
    color,
  };
}

const COL_POINTS: { x: number; y: number }[][] = [
  [
    { x: -1, y: -4 },
    { x: 0, y: -4 },
    { x: 1, y: -4 },
  ],
  [
    { x: 1, y: -3 },
    { x: 1, y: -2 },
    { x: 1, y: -1 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 1, y: 2 },
    { x: 1, y: 3 },
  ],
  [
    { x: -1, y: 4 },
    { x: 0, y: 4 },
    { x: 1, y: 4 },
  ],
  [
    { x: -1, y: -3 },
    { x: -1, y: -2 },
    { x: -1, y: -1 },
    { x: -1, y: 0 },
    { x: -1, y: 1 },
    { x: -1, y: 2 },
    { x: -1, y: 3 },
  ],
];
const COL_POINT_COUNT = [3, 7, 3, 7];

export function calculateReactionForce(
  terrain: Terrain,
  width: number,
  height: number,
  newX: number,
  newY: number,
  dir: number,
): number {
  let reacts = 0;
  const pts = COL_POINTS[dir];
  const count = COL_POINT_COUNT[dir];
  for (let i = 0; i < count; i++) {
    const colX = newX + pts[i].x;
    const colY = newY + pts[i].y;
    if (colX < 0 || colY < 0 || colX >= width || colY >= height || !terrain.isBg(colX, colY)) {
      reacts++;
    }
  }
  return reacts;
}

export function processWormPhysics(w: WormState, _terrain: Terrain, _width: number, _height: number): void {
  const reacts = w.reacts;

  if (reacts[2] > 0) {
    w.vel.x = Math.imul(w.vel.x, C.WormFricMult) / C.WormFricDiv;
  }

  const absVelX = absFixed(w.vel.x);
  const absVelY = absFixed(w.vel.y);

  const rh = reacts[w.vel.x >= 0 ? 3 : 1];
  const rv = reacts[w.vel.y >= 0 ? 2 : 0];
  const mbh = w.vel.x > 0 ? C.MinBounceRight : C.MinBounceLeft;
  const mbv = w.vel.y > 0 ? C.MinBounceDown : C.MinBounceUp;

  if (w.vel.x && rh) {
    if (absVelX > mbh) {
      w.vel.x = (-w.vel.x / 3) | 0;
    } else {
      w.vel.x = 0;
    }
  }

  if (w.vel.y && rv) {
    if (absVelY > mbv) {
      w.vel.y = (-w.vel.y / 3) | 0;
    } else {
      w.vel.y = 0;
    }
  }

  if (reacts[2] === 0) {
    w.vel.y = (w.vel.y + C.WormGravity) | 0;
  }

  if (reacts[w.vel.x >= 0 ? 3 : 1] < 2) {
    w.pos.x = (w.pos.x + w.vel.x) | 0;
  }
  if (reacts[w.vel.y >= 0 ? 2 : 0] < 2) {
    w.pos.y = (w.pos.y + w.vel.y) | 0;
  }
}

export function wormBodyHit(w: WormState, px: number, py: number, dist: number): boolean {
  if (!w.visible) return false;
  const wx = ftoi(w.pos.x) - 7;
  const wy = ftoi(w.pos.y) - 5;
  const dx = px - wx;
  const dy = py - wy;
  return Math.abs(dx) <= 8 + dist && Math.abs(dy) <= 10 + dist;
}

export function initWormWeapons(w: WormState, defs: readonly WeaponDef[]): void {
  for (let i = 0; i < w.weapons.length; i++) {
    const def = defs[w.weapons[i]!.weaponIndex] ?? defs[0]!;
    w.weapons[i].ammo = def.ammo;
    w.weapons[i].delayLeft = 0;
    w.weapons[i].loadingLeft = 0;
  }
  w.currentWeapon = 0;
}

export function applyWormInputEdges(w: WormState, input: number): void {
  w.controlPrev = w.controlCur;
  w.controlCur = input & 0x7f;
}

export function wormCanAct(w: WormState): boolean {
  return w.visible && w.connected && !w.eliminated && w.lives > 0;
}

export function pressed(w: WormState, bit: number): boolean {
  return inputBit(w.controlCur, bit);
}

export function pressedOnce(w: WormState, bit: number): boolean {
  return edgePressed(w.controlCur, w.controlPrev, bit);
}