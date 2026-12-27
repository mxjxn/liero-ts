/** Weapon definitions imported from OpenLiero TC (see data/generated.ts). */

import { WEAPONS, WEAPON_TYPES } from "./data/generated.js";

export { WEAPON_TYPES };

export const SHOT_NORMAL = 0;
export const SHOT_TYPE1 = 1;
export const SHOT_STEERABLE = 2;
export const SHOT_TYPE2 = 3;
export const SHOT_LASER = 4;

export type WeaponDef = (typeof WEAPONS)[number];

export const OPENLIERO_WEAPONS: readonly WeaponDef[] = WEAPONS;
export const WEAPON_COUNT = WEAPONS.length;

export function weaponById(id: number): WeaponDef {
  return WEAPONS[id] ?? WEAPONS[0]!;
}

export function weaponIndexByName(name: string): number {
  const i = WEAPON_TYPES.indexOf(name as (typeof WEAPON_TYPES)[number]);
  return i >= 0 ? i : 0;
}

/** Default Liero loadout indices: shotgun, chaingun, rifle, bazooka, dirtball. */
export const DEFAULT_LOADOUT_INDICES = [0, 1, 2, 3, 4] as const;

export function computedLoadingTime(def: WeaponDef, loadingTimePct = 100): number {
  let ret = (loadingTimePct * def.loadingTime) / 100;
  if (ret === 0) ret = 1;
  return ret | 0;
}

// Legacy aliases for tests / client
export enum WeaponId {
  Shotgun = 0,
  Chaingun = 1,
  Rifle = 2,
  Bazooka = 3,
  Dirtball = 4,
  Grenade = 10,
  GaussGun = 39,
}