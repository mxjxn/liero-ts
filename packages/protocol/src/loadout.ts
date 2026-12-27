import { NUM_WEAPON_SLOTS, WEAPON_COUNT } from "@liero/sim";
import { DEFAULT_LOADOUT_INDICES } from "@liero/sim";

export function defaultLoadout(): number[] {
  return [...DEFAULT_LOADOUT_INDICES];
}

export function validateLoadout(weapons: number[]): string | null {
  if (weapons.length !== NUM_WEAPON_SLOTS) {
    return `Loadout must have exactly ${NUM_WEAPON_SLOTS} weapons`;
  }
  const seen = new Set<number>();
  for (const w of weapons) {
    if (!Number.isInteger(w) || w < 0 || w >= WEAPON_COUNT) {
      return `Invalid weapon index: ${w}`;
    }
    if (seen.has(w)) return "Duplicate weapons in loadout";
    seen.add(w);
  }
  return null;
}