import type { FixedVec2 } from "./fixed.js";

export interface WObject {
  active: boolean;
  weaponId: number;
  ownerSlot: number;
  pos: FixedVec2;
  vel: FixedVec2;
  curFrame: number;
  timeLeft: number;
  hasHit: boolean;
}

export function createWObjectPool(size: number): WObject[] {
  return Array.from({ length: size }, () => ({
    active: false,
    weaponId: 0,
    ownerSlot: 0,
    pos: { x: 0, y: 0 },
    vel: { x: 0, y: 0 },
    curFrame: 0,
    timeLeft: 0,
    hasHit: false,
  }));
}

export interface SObject {
  active: boolean;
  x: number;
  y: number;
  typeId: number;
  timer: number;
  ownerSlot: number;
}

export function createSObjectPool(size: number): SObject[] {
  return Array.from({ length: size }, () => ({
    active: false,
    x: 0,
    y: 0,
    typeId: -1,
    timer: 0,
    ownerSlot: -1,
  }));
}

export function allocPool<T extends { active: boolean }>(pool: T[]): T | null {
  for (const o of pool) {
    if (!o.active) {
      o.active = true;
      return o;
    }
  }
  return null;
}