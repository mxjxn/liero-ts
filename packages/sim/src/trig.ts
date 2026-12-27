import type { FixedVec2 } from "./fixed.js";

/** 128-entry direction table (OpenLiero `cossin_table`). */
export const cosSinTable: FixedVec2[] = new Array(128);

function initCosSinTable(): void {
  for (let i = 0; i < 128; i++) {
    const angle = (i / 128) * Math.PI * 2;
    const x = Math.round(Math.cos(angle) * 65536);
    const y = Math.round(Math.sin(angle) * 65536);
    cosSinTable[i] = { x, y };
  }
}
initCosSinTable();

export function vectorLength(x: number, y: number): number {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const mn = Math.min(ax, ay);
  const mx = Math.max(ax, ay);
  return ((mx * 377 + mn * 201) >> 8) | 0;
}