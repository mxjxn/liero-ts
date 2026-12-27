import type { FixedVec2 } from "./fixed.js";
import type { WeaponId } from "./weapons.js";

export enum WObjKind {
  Bullet = 0,
  Rocket = 1,
  Grenade = 2,
  Dirtball = 3,
}

export interface WObject {
  active: boolean;
  kind: WObjKind;
  weaponId: WeaponId;
  ownerSlot: number;
  pos: FixedVec2;
  vel: FixedVec2;
  angle: number;
  fuse: number;
  dirtRadius: number;
  explodeRadius: number;
  damage: number;
}

export function createWObjectPool(size: number): WObject[] {
  return Array.from({ length: size }, () => ({
    active: false,
    kind: WObjKind.Bullet,
    weaponId: 0,
    ownerSlot: 0,
    pos: { x: 0, y: 0 },
    vel: { x: 0, y: 0 },
    angle: 0,
    fuse: 0,
    dirtRadius: 0,
    explodeRadius: 0,
    damage: 0,
  }));
}

export interface SObject {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  timer: number;
  ownerSlot: number;
}

export function createSObjectPool(size: number): SObject[] {
  return Array.from({ length: size }, () => ({
    active: false,
    x: 0,
    y: 0,
    radius: 0,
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