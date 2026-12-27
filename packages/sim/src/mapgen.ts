import type { RngState } from "./rng.js";
import { rand } from "./rng.js";
import { BG_MATERIAL, DIRT_MATERIAL, ROCK_MATERIAL } from "./material.js";
import { MAP_HEIGHT, MAP_WIDTH } from "./constants.js";
import type { Terrain } from "./terrain.js";

/** Procedural dirt cave map (not Liero random level; good for local testing). */
export function generateDirtMap(terrain: Terrain, rng: RngState): void {
  const w = MAP_WIDTH;
  const h = MAP_HEIGHT;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      terrain.cells[y * w + x] = DIRT_MATERIAL;
    }
  }

  for (let y = 0; y < h; y++) {
    terrain.setPixel(0, y, ROCK_MATERIAL);
    terrain.setPixel(w - 1, y, ROCK_MATERIAL);
  }
  for (let x = 0; x < w; x++) {
    terrain.setPixel(x, 0, ROCK_MATERIAL);
    terrain.setPixel(x, h - 1, ROCK_MATERIAL);
  }

  carveEllipses(terrain, rng, w * 0.25, h * 0.35, 80, 50);
  carveEllipses(terrain, rng, w * 0.7, h * 0.55, 90, 60);
  carveEllipses(terrain, rng, w * 0.45, h * 0.75, 70, 40);

  for (let i = 0; i < 120; i++) {
    const cx = 20 + rand(rng, w - 40);
    const cy = 20 + rand(rng, h - 40);
    const r = 4 + rand(rng, 12);
    carveDisc(terrain, cx, cy, r);
  }
}

function carveEllipses(
  terrain: Terrain,
  rng: RngState,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): void {
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy < 1) {
        terrain.setPixel(x, y, BG_MATERIAL);
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    const ox = (rand(rng, 40) - 20) | 0;
    const oy = (rand(rng, 40) - 20) | 0;
    carveDisc(terrain, (cx + ox) | 0, (cy + oy) | 0, 8 + rand(rng, 15));
  }
}

function carveDisc(terrain: Terrain, cx: number, cy: number, r: number): void {
  const r2 = r * r;
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) {
        terrain.setPixel(x, y, BG_MATERIAL);
      }
    }
  }
}