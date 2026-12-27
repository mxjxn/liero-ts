/** One byte per player per tick (OpenLiero control packing). */

export const Input = {
  Up: 0,
  Down: 1,
  Left: 2,
  Right: 3,
  Fire: 4,
  Change: 5,
  Jump: 6,
} as const;

export function inputBit(byte: number, bit: number): boolean {
  return ((byte >> bit) & 1) === 1;
}

export function packInput(flags: boolean[]): number {
  let b = 0;
  for (let i = 0; i < 7; i++) {
    if (flags[i]) b |= 1 << i;
  }
  return b & 0x7f;
}

export function edgePressed(cur: number, prev: number, bit: number): boolean {
  return inputBit(cur, bit) && !inputBit(prev, bit);
}