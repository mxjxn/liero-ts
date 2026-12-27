/** Material flags (OpenLiero Material). */

import { MATERIAL_RAW } from "./data/generated.js";

export const MatFlag = {
  Dirt: 1 << 0,
  Dirt2: 1 << 1,
  Rock: 1 << 2,
  Background: 1 << 3,
  SeeShadow: 1 << 4,
  WormM: 1 << 5,
} as const;

export const BG_MATERIAL = 9;
export const DIRT_MATERIAL = 1;
export const ROCK_MATERIAL = 4;

export const MATERIAL_FLAGS: Uint16Array = (() => {
  const flags = new Uint16Array(256);
  for (let i = 0; i < MATERIAL_RAW.length; i++) {
    flags[i] = MATERIAL_RAW[i]!;
  }
  return flags;
})();

export function matFlags(index: number): number {
  return MATERIAL_FLAGS[index] ?? 0;
}

export function isBackground(index: number): boolean {
  return (matFlags(index) & MatFlag.Background) !== 0;
}

export function isDirt(index: number): boolean {
  const f = matFlags(index);
  return (f & (MatFlag.Dirt | MatFlag.Dirt2)) !== 0;
}

export function isRock(index: number): boolean {
  return (matFlags(index) & MatFlag.Rock) !== 0;
}

export function isDirtOrRock(index: number): boolean {
  const f = matFlags(index);
  return (f & (MatFlag.Dirt | MatFlag.Dirt2 | MatFlag.Rock)) !== 0;
}

export function isWormMaterial(index: number): boolean {
  return (matFlags(index) & MatFlag.WormM) !== 0;
}

export function anyDirt(flags: number): boolean {
  return (flags & (MatFlag.Dirt | MatFlag.Dirt2)) !== 0;
}

export function dirtBack(flags: number): boolean {
  return (flags & (MatFlag.Dirt | MatFlag.Dirt2 | MatFlag.Background)) !== 0;
}

export function seeShadow(flags: number): boolean {
  return (flags & MatFlag.SeeShadow) !== 0;
}

export function materialColor(index: number): number {
  if (isBackground(index)) return 0x1a2433;
  if (isRock(index)) return 0x5c5c66;
  if (isDirt(index)) return 0x8b5a2b;
  if (index === 0) return 0x2d1f14;
  return 0x444444;
}