import { SOBJECT_TYPES } from "./data/generated.js";
import { drawDirtEffect } from "./dirt.js";
import { ftoi, itof } from "./fixed.js";
import { allocPool, type SObject } from "./objects.js";
import type { RngState } from "./rng.js";
import type { Terrain } from "./terrain.js";
import type { WormState } from "./worm.js";

export interface ExplosionWorld {
  rng: RngState;
  terrain: Terrain;
  worms: WormState[];
  sobjects: SObject[];
}

export function spawnSObjectExplosion(
  state: ExplosionWorld,
  typeId: number,
  x: number,
  y: number,
  ownerSlot: number,
  onDamage: (worm: WormState, amount: number, bySlot: number) => void,
): void {
  if (typeId < 0 || typeId >= SOBJECT_TYPES.length) return;
  const def = SOBJECT_TYPES[typeId]!;
  const s = allocPool(state.sobjects);
  if (!s) return;
  s.x = x - 8;
  s.y = y - 8;
  s.typeId = typeId;
  s.timer = 8;
  s.ownerSlot = ownerSlot;

  const detect = def.detectRange ?? 0;
  const damage = def.damage ?? 0;
  const blowAway = def.blowAway ?? 0;
  if (detect > 0 && damage > 0) {
    for (const w of state.worms) {
      if (!w.visible) continue;
      const wx = ftoi(w.pos.x);
      const wy = ftoi(w.pos.y);
      if (wx >= x + detect || wx <= x - detect || wy >= y + detect || wy <= y - detect) continue;

      let delta = wx - x;
      let power = detect - Math.abs(delta);
      let powerSum = power;
      if (Math.abs(w.vel.x) < itof(2)) {
        w.vel.x = (w.vel.x + (delta > 0 ? 1 : -1) * blowAway * power) | 0;
      }
      delta = wy - y;
      power = detect - Math.abs(delta);
      powerSum = ((powerSum + power) / 2) | 0;
      if (Math.abs(w.vel.y) < itof(2)) {
        w.vel.y = (w.vel.y + (delta > 0 ? 1 : -1) * blowAway * power) | 0;
      }
      let z = (damage * powerSum) | 0;
      if (detect) z = (z / detect) | 0;
      if (z > 0) onDamage(w, z, ownerSlot);
    }
  }

  const dirt = def.dirtEffect ?? -1;
  if (dirt >= 0) {
    drawDirtEffect(state.rng, state.terrain, dirt, x - 7, y - 7);
  }
}

export function processSObjectTimers(state: { sobjects: SObject[] }): void {
  for (const s of state.sobjects) {
    if (!s.active) continue;
    s.timer--;
    if (s.timer <= 0) s.active = false;
  }
}