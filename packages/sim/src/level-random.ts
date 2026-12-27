import { LARGE_SPRITES, STONE_TAB } from "./data/generated.js";
import { MAP_HEIGHT, MAP_WIDTH } from "./constants.js";
import { blitStone, drawDirtEffect, makeShadow, setPixelMat } from "./dirt.js";
import { matFlags, MatFlag } from "./material.js";
import type { RngState } from "./rng.js";
import { rand } from "./rng.js";
import type { Terrain } from "./terrain.js";

function spritePtr(index: number): Uint8Array {
  return LARGE_SPRITES.subarray(index * 256, index * 256 + 256);
}

/** OpenLiero `Level::GenerateDirtPattern`. */
export function generateDirtPattern(terrain: Terrain, rng: RngState): void {
  terrain.cells.fill(0);
  setPixelMat(terrain, 0, 0, rand(rng, 7) + 12);
  for (let y = 1; y < terrain.height; y++) {
    setPixelMat(terrain, 0, y, ((rand(rng, 7) + 12) + terrain.get(0, y - 1)) >> 1);
  }
  for (let x = 1; x < terrain.width; x++) {
    setPixelMat(terrain, x, 0, ((rand(rng, 7) + 12) + terrain.get(x - 1, 0)) >> 1);
  }
  for (let y = 1; y < terrain.height; y++) {
    for (let x = 1; x < terrain.width; x++) {
      setPixelMat(
        terrain,
        x,
        y,
        (terrain.get(x - 1, y) + terrain.get(x, y - 1) + rand(rng, 8) + 12) / 3,
      );
    }
  }

  let count = rand(rng, 100);
  for (let i = 0; i < count; i++) {
    const kX = rand(rng, terrain.width) - 8;
    const kY = rand(rng, terrain.height) - 8;
    const kTemp = rand(rng, 4) + 69;
    const image = spritePtr(kTemp);
    for (let cy = 0; cy < 16; cy++) {
      const kMy = cy + kY;
      if (kMy < 0 || kMy >= terrain.height) continue;
      for (let cx = 0; cx < 16; cx++) {
        const kMx = cx + kX;
        if (kMx < 0 || kMx >= terrain.width) continue;
        const src = image[cy * 16 + cx]!;
        if (src > 0) {
          const kPix = terrain.get(kMx, kMy);
          if (kPix > 176 && kPix < 180) setPixelMat(terrain, kMx, kMy, (src + kPix) / 2);
          else setPixelMat(terrain, kMx, kMy, src);
        }
      }
    }
  }

  count = rand(rng, 15);
  for (let i = 0; i < count; i++) {
    const kX = rand(rng, terrain.width) - 8;
    const kY = rand(rng, terrain.height) - 8;
    const kWhich = rand(rng, 4) + 56;
    blitStone(terrain, spritePtr(kWhich), kX, kY);
  }
}

function isNoRock(terrain: Terrain, size: number, x: number, y: number): boolean {
  const x2 = Math.min(x + size + 1, terrain.width);
  const y2 = Math.min(y + size + 1, terrain.height);
  const x1 = Math.max(x, 0);
  const y1 = Math.max(y, 0);
  for (let yy = y1; yy < y2; yy++) {
    for (let xx = x1; xx < x2; xx++) {
      if (matFlags(terrain.get(xx, yy)) & MatFlag.Rock) return false;
    }
  }
  return true;
}

/** OpenLiero `Level::GenerateRandom` (504×350 default). */
export function generateRandomLevel(terrain: Terrain, rng: RngState): void {
  terrain.cells.fill(0);
  generateDirtPattern(terrain, rng);

  let count = rand(rng, 50) + 5;
  for (let i = 0; i < count; i++) {
    let cx = rand(rng, terrain.width) - 8;
    let cy = rand(rng, terrain.height) - 8;
    const kDx = rand(rng, 11) - 5;
    const kDy = rand(rng, 5) - 2;
    const kCount2 = rand(rng, 12);
    for (let j = 0; j < kCount2; j++) {
      const kCount3 = rand(rng, 5);
      for (let k = 0; k < kCount3; k++) {
        cx += kDx;
        cy += kDy;
        drawDirtEffect(rng, terrain, 1, cx, cy);
      }
      cx -= (kCount3 + 1) * kDx;
      cy -= (kCount3 + 1) * kDy;
      cx += rand(rng, 7) - 3;
      cy += rand(rng, 15) - 7;
    }
  }

  const kMaxTries = terrain.width * terrain.height;
  count = rand(rng, 15) + 5;
  for (let i = 0; i < count; i++) {
    let cx = 0;
    let cy = 0;
    let tries = 0;
    do {
      cx = rand(rng, terrain.width) - 16;
      cy = rand(rng, 4) === 0 ? terrain.height - 1 - rand(rng, 20) : rand(rng, terrain.height) - 16;
    } while (!isNoRock(terrain, 32, cx, cy) && ++tries < kMaxTries);
    if (tries >= kMaxTries) continue;
    const kRock = rand(rng, 3);
    const tab = STONE_TAB[kRock]!;
    blitStone(terrain, spritePtr(tab[0]!), cx, cy);
    blitStone(terrain, spritePtr(tab[1]!), cx + 16, cy);
    blitStone(terrain, spritePtr(tab[2]!), cx, cy + 16);
    blitStone(terrain, spritePtr(tab[3]!), cx + 16, cy + 16);
  }

  count = rand(rng, 25) + 5;
  for (let i = 0; i < count; i++) {
    let cx = 0;
    let cy = 0;
    let tries = 0;
    do {
      cx = rand(rng, terrain.width) - 8;
      cy = rand(rng, 5) === 0 ? terrain.height - 1 - rand(rng, 13) : rand(rng, terrain.height) - 8;
    } while (!isNoRock(terrain, 15, cx, cy) && ++tries < kMaxTries);
    if (tries >= kMaxTries) continue;
    blitStone(terrain, spritePtr(rand(rng, 6) + 3), cx, cy);
  }

  makeShadow(terrain);
  terrain.dirtyList = [];
}

export function resizeTerrain(terrain: Terrain, w = MAP_WIDTH, h = MAP_HEIGHT): void {
  terrain.cells = new Uint8Array(w * h);
  terrain.dirtyList = [];
}