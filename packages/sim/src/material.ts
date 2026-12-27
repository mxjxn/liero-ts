/** Material flags (OpenLiero Material). */

export const MatFlag = {
  Dirt: 1 << 0,
  Dirt2: 1 << 1,
  Rock: 1 << 2,
  Background: 1 << 3,
  WormM: 1 << 4,
} as const;

export const BG_MATERIAL = 9;
export const DIRT_MATERIAL = 1;
export const ROCK_MATERIAL = 4;

/** Default palette index -> flags (from tc.cfg materials array, simplified). */
export const MATERIAL_FLAGS: Uint16Array = (() => {
  const raw = [
    0, 9, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4,
    32, 32, 32, 32, 32, 32, 32, 32, 32, 0,
  ];
  const flags = new Uint16Array(256);
  for (let i = 0; i < raw.length; i++) {
    flags[i] = raw[i];
  }
  for (let i = 0; i < 256; i++) {
    if (flags[i] & 9) flags[i] |= MatFlag.Background;
    if (flags[i] & 1) flags[i] |= MatFlag.Dirt;
    if (flags[i] & 4) flags[i] |= MatFlag.Rock;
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

export function materialColor(index: number): number {
  if (isBackground(index)) return 0x1a2433;
  if (isRock(index)) return 0x5c5c66;
  if (isDirt(index)) return 0x8b5a2b;
  if (index === 0) return 0x2d1f14;
  return 0x444444;
}