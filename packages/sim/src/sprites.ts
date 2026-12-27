import { LARGE_SPRITES } from "./data/generated.js";

export function spritePtr(index: number): Uint8Array {
  const off = index * 256;
  return LARGE_SPRITES.subarray(off, off + 256);
}