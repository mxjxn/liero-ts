import { DIRT_TEXTURES, LARGE_SPRITES } from "./data/generated.js";
import { matFlags, MatFlag, anyDirt, seeShadow } from "./material.js";
import type { RngState } from "./rng.js";
import { rand } from "./rng.js";
import type { Terrain } from "./terrain.js";

function spritePtr(index: number): Uint8Array {
  const off = index * 256;
  return LARGE_SPRITES.subarray(off, off + 256);
}

export function setPixelMat(terrain: Terrain, x: number, y: number, pal: number): void {
  terrain.setPixel(x, y, pal);
}

export function blitStone(terrain: Terrain, mem: Uint8Array, x: number, y: number): void {
  const w = 16;
  const h = 16;
  for (let cy = 0; cy < h; cy++) {
    const my = cy + y;
    if (my < 0 || my >= terrain.height) continue;
    for (let cx = 0; cx < w; cx++) {
      const mx = cx + x;
      if (mx < 0 || mx >= terrain.width) continue;
      const c = mem[cy * 16 + cx];
      if (c) setPixelMat(terrain, mx, my, c);
    }
  }
}

export function drawDirtEffect(
  rng: RngState,
  terrain: Terrain,
  dirtEffect: number,
  x: number,
  y: number,
): void {
  if (dirtEffect < 0 || dirtEffect >= DIRT_TEXTURES.length) return;
  const tex = DIRT_TEXTURES[dirtEffect]!;
  const tFrame = spritePtr(tex.sframe + rand(rng, tex.rframe));
  const mFrame = spritePtr(tex.mframe);
  const maxY = terrain.height - 1;

  for (let cy = 0; cy < 16; cy++) {
    const my = cy + y;
    if (my < 0 || my >= maxY) continue;
    for (let cx = 0; cx < 16; cx++) {
      const mx = cx + x;
      if (mx < 0 || mx >= terrain.width) continue;
      const c = mFrame[cy * 16 + cx];
      const f = matFlags(terrain.get(mx, my));
      if (tex.ndrawback) {
        if (c === 6 && anyDirt(f)) {
          const pal = tFrame[((my & 15) << 4) + (mx & 15)]!;
          setPixelMat(terrain, mx, my, pal);
        } else if (c === 1) {
          if (f & MatFlag.Dirt2) setPixelMat(terrain, mx, my, 2);
          else if (f & MatFlag.Dirt) setPixelMat(terrain, mx, my, 1);
        }
      } else {
        if ((c === 10 || c === 6) && (f & MatFlag.Background)) {
          const pal = tFrame[((my & 15) << 4) + (mx & 15)]!;
          setPixelMat(terrain, mx, my, pal);
        } else if (c === 2 && (f & MatFlag.Background)) {
          setPixelMat(terrain, mx, my, 2);
        } else if (c === 1 && (f & MatFlag.Background)) {
          setPixelMat(terrain, mx, my, 1);
        }
      }
    }
  }
}

export function makeShadow(terrain: Terrain): void {
  for (let x = 0; x < terrain.width - 3; x++) {
    for (let y = 3; y < terrain.height; y++) {
      const f = matFlags(terrain.get(x, y));
      const fAbove = matFlags(terrain.get(x + 3, y - 3));
      if (seeShadow(f) && (fAbove & (MatFlag.Dirt | MatFlag.Dirt2 | MatFlag.Rock))) {
        setPixelMat(terrain, x, y, terrain.get(x, y) + 4);
      }
      const pix = terrain.get(x, y);
      if (pix >= 12 && pix <= 18 && (fAbove & MatFlag.Rock)) {
        let np = pix - 2;
        if (np < 12) np = 12;
        setPixelMat(terrain, x, y, np);
      }
    }
  }
  for (let x = 0; x < terrain.width; x++) {
    if (isBgIndex(terrain.get(x, terrain.height - 1))) {
      setPixelMat(terrain, x, terrain.height - 1, 13);
    }
  }
}

function isBgIndex(index: number): boolean {
  return (matFlags(index) & MatFlag.Background) !== 0;
}