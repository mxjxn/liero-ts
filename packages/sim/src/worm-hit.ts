import { WORM_HIT_MASKS } from "./data/generated.js";
import { ftoi } from "./fixed.js";
import type { WormState } from "./worm.js";

/** OpenLiero `CheckForSpecWormHit` with palette worm masks. */
export function checkWormSpriteHit(
  w: WormState,
  hitX: number,
  hitY: number,
  dist: number,
): boolean {
  if (!w.visible) return false;
  const maskIndex = w.currentFrame * 2 + w.direction;
  const mask = WORM_HIT_MASKS[maskIndex];
  if (!mask) return false;

  const kDeltaX = hitX - ftoi(w.pos.x) + 7;
  const kDeltaY = hitY - ftoi(w.pos.y) + 5;

  const x1 = Math.max(kDeltaX - dist, 0);
  const y1 = Math.max(kDeltaY - dist, 0);
  const x2 = Math.min(kDeltaX + dist + 1, 16);
  const y2 = Math.min(kDeltaY + dist + 1, 16);

  for (let cy = y1; cy < y2; cy++) {
    for (let cx = x1; cx < x2; cx++) {
      if (mask[cy * 16 + cx]) return true;
    }
  }
  return false;
}

export function angleFrame(w: WormState): number {
  let x = ftoi(w.aimingAngle) - 12;
  if (w.direction !== 0) x -= 49;
  x >>= 3;
  if (x < 0) x = 0;
  else if (x > 6) x = 6;
  if (w.direction !== 0) x = 6 - x;
  return x;
}

export function updateWormFrame(w: WormState, tick: number): void {
  const animFrame = w.animate ? (tick & 31) >> 3 : 0;
  const animTab = [0, 1, 2, 1];
  w.currentFrame = angleFrame(w) + animTab[animFrame]!;
}