/** 16.16 fixed-point (OpenLiero `fixed` = signed int32). */

export type Fixed = number;

export function itof(v: number): Fixed {
  return (v << 16) | 0;
}

export function ftoi(v: Fixed): number {
  return v >> 16;
}

export interface FixedVec2 {
  x: Fixed;
  y: Fixed;
}

export const FIXED_ZERO_VEC: FixedVec2 = { x: 0, y: 0 };

export function fvec(x: Fixed, y: Fixed): FixedVec2 {
  return { x, y };
}

export function fvecAdd(a: FixedVec2, b: FixedVec2): FixedVec2 {
  return { x: (a.x + b.x) | 0, y: (a.y + b.y) | 0 };
}

export function fvecSub(a: FixedVec2, b: FixedVec2): FixedVec2 {
  return { x: (a.x - b.x) | 0, y: (a.y - b.y) | 0 };
}

export function fvecScale(v: FixedVec2, s: number): FixedVec2 {
  return { x: Math.imul(v.x, s), y: Math.imul(v.y, s) };
}

export function fvecDiv(v: FixedVec2, d: number): FixedVec2 {
  return { x: (v.x / d) | 0, y: (v.y / d) | 0 };
}

export function absFixed(v: Fixed): Fixed {
  return v < 0 ? -v : v;
}