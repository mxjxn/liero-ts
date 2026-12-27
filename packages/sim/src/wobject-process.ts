import { drawDirtEffect } from "./dirt.js";
import { ftoi, fvecAdd, itof } from "./fixed.js";
import { matFlags, MatFlag } from "./material.js";
import type { WObject } from "./objects.js";
import { rand } from "./rng.js";
import type { Terrain } from "./terrain.js";
import { cosSinTable } from "./trig.js";
import { checkWormSpriteHit } from "./worm-hit.js";
import {
  OPENLIERO_WEAPONS,
  SHOT_LASER,
  SHOT_STEERABLE,
  SHOT_TYPE1,
  SHOT_TYPE2,
  type WeaponDef,
} from "./weapons.js";
import type { WormState } from "./worm.js";

export interface ProjectileSimContext {
  tick: number;
  rng: import("./rng.js").RngState;
  terrain: Terrain;
  worms: WormState[];
  wobjects: WObject[];
  onExplode?: (x: number, y: number, owner: number, typeId: number) => void;
  onDamage: (worm: WormState, amount: number, bySlot: number) => void;
  spawnExplosion: (typeId: number, x: number, y: number, ownerSlot: number) => void;
}

function dirtRock(terrain: Terrain, x: number, y: number): boolean {
  return (matFlags(terrain.get(x, y)) & (MatFlag.Dirt | MatFlag.Dirt2 | MatFlag.Rock)) !== 0;
}

export function fireWeaponProjectile(
  ctx: ProjectileSimContext,
  def: WeaponDef,
  angle: number,
  wormVel: { x: number; y: number },
  speed: number,
  muzzle: { x: number; y: number },
  ownerSlot: number,
): void {
  for (let part = 0; part < def.parts; part++) {
    let obj: WObject | null = null;
    for (const cand of ctx.wobjects) {
      if (!cand.active) {
        obj = cand;
        break;
      }
    }
    if (!obj) return;
    obj.active = true;
    obj.weaponId = def.id;
    obj.ownerSlot = ownerSlot;
    obj.pos = { x: muzzle.x, y: muzzle.y };
    obj.hasHit = false;
    let vx = Math.imul(cosSinTable[angle & 127].x, speed) / 100 + wormVel.x;
    let vy = Math.imul(cosSinTable[angle & 127].y, speed) / 100 + wormVel.y;
    obj.vel = { x: vx | 0, y: vy | 0 };
    if (def.distribution) {
      obj.vel.x += rand(ctx.rng, def.distribution * 2) - def.distribution;
      obj.vel.y += rand(ctx.rng, def.distribution * 2) - def.distribution;
    }
    obj.timeLeft = def.timeToExplo;
    if (def.timeToExploV) obj.timeLeft -= rand(ctx.rng, def.timeToExploV);
    initProjectileFrame(ctx, obj, def, angle);
  }
}

function initProjectileFrame(
  ctx: ProjectileSimContext,
  obj: WObject,
  def: WeaponDef,
  angle: number,
): void {
  if (def.startFrame >= 0) {
    if (def.shotType === 0) {
      if (def.loopAnim) {
        obj.curFrame = def.numFrames ? rand(ctx.rng, def.numFrames + 1) : rand(ctx.rng, 2);
      } else obj.curFrame = 0;
    } else if (def.shotType === SHOT_TYPE1) {
      let a = angle;
      if (a > 64) a--;
      let cf = (a - 12) >> 3;
      if (cf < 0) cf = 0;
      else if (cf > 12) cf = 12;
      obj.curFrame = cf;
    } else if (def.shotType === SHOT_TYPE2 || def.shotType === SHOT_STEERABLE) {
      obj.curFrame = angle;
    } else obj.curFrame = 0;
  } else {
    obj.curFrame = def.colorBullets - rand(ctx.rng, 2);
  }
}

function blowUpObject(ctx: ProjectileSimContext, obj: WObject, def: WeaponDef): void {
  const x = ftoi(obj.pos.x);
  const y = ftoi(obj.pos.y);
  const createOnExp = "createOnExp" in def ? (def.createOnExp as number) : -1;
  if (createOnExp >= 0) ctx.spawnExplosion(createOnExp, x, y, obj.ownerSlot);
  if (def.dirtEffect >= 0) drawDirtEffect(ctx.rng, ctx.terrain, def.dirtEffect, x - 7, y - 7);
  obj.active = false;
}

export function processAllWObjects(ctx: ProjectileSimContext): void {
  const ownerWorms = ctx.worms;
  for (const obj of ctx.wobjects) {
    if (!obj.active) continue;
    const def = OPENLIERO_WEAPONS[obj.weaponId] ?? OPENLIERO_WEAPONS[0]!;
    const owner = ownerWorms[obj.ownerSlot];

    let iter = 0;
    let doExplode = false;
    let doRemove = false;

    do {
      iter++;
      obj.pos = fvecAdd(obj.pos, obj.vel);

      if (def.shotType === SHOT_TYPE2 && owner) {
        const dir = cosSinTable[obj.curFrame & 127];
        let newVel = {
          x: Math.imul(dir.x, def.speed) / 100,
          y: Math.imul(dir.y, def.speed) / 100,
        };
        const pressedUp = owner.controlCur & (1 << 0);
        if (owner.visible && pressedUp) {
          newVel = {
            x: newVel.x + Math.imul(dir.x, def.addSpeed) / 100,
            y: newVel.y + Math.imul(dir.y, def.addSpeed) / 100,
          };
        }
        obj.vel = {
          x: ((obj.vel.x * 8 + newVel.x) / 9) | 0,
          y: ((obj.vel.y * 8 + newVel.y) / 9) | 0,
        };
      } else if (def.shotType === 3) {
        const dir = cosSinTable[obj.curFrame & 127];
        obj.vel = {
          x: (obj.vel.x + Math.imul(dir.x, def.addSpeed) / 100) | 0,
          y: (obj.vel.y + Math.imul(dir.y, def.addSpeed) / 100) | 0,
        };
        if (def.distribution) {
          obj.vel.x += rand(ctx.rng, def.distribution * 2) - def.distribution;
          obj.vel.y += rand(ctx.rng, def.distribution * 2) - def.distribution;
        }
      }

      applyBounce(ctx, obj, def);

      if (def.multSpeed !== 100) {
        obj.vel = {
          x: Math.imul(obj.vel.x, def.multSpeed) / 100,
          y: Math.imul(obj.vel.y, def.multSpeed) / 100,
        };
      }

      let inewX = ftoi(obj.pos.x + obj.vel.x);
      let inewY = ftoi(obj.pos.y + obj.vel.y);
      const t = ctx.terrain;
      if (inewX < 0) obj.pos.x = 0;
      if (inewY < 0) obj.pos.y = 0;
      if (inewX >= t.width) obj.pos.x = itof(t.width - 1);
      if (inewY >= t.height) obj.pos.y = itof(t.height - 1);

      inewX = ftoi(obj.pos.x + obj.vel.x);
      inewY = ftoi(obj.pos.y + obj.vel.y);

      if (
        inewX < 0 ||
        inewY < 0 ||
        inewX >= t.width ||
        inewY >= t.height ||
        dirtRock(t, inewX, inewY)
      ) {
        if (def.bounce === 0) {
          if (def.explGround) doExplode = true;
          else {
            obj.vel = { x: 0, y: 0 };
          }
        }
      } else {
        obj.vel.y = (obj.vel.y + def.gravity) | 0;
      }

      if (def.timeToExplo > 0) {
        obj.timeLeft--;
        if (obj.timeLeft < 0) doExplode = true;
      }

      const px = ftoi(obj.pos.x);
      const py = ftoi(obj.pos.y);
      for (const worm of ctx.worms) {
        if (!(def.hitDamage || def.blowAway || def.bloodOnHit || def.wormCollide)) continue;
        if (
          checkWormSpriteHit(worm, px, py, def.detectDistance)
        ) {
          worm.vel = {
            x: (worm.vel.x + Math.imul(obj.vel.x, def.blowAway) / 100) | 0,
            y: (worm.vel.y + Math.imul(obj.vel.y, def.blowAway) / 100) | 0,
          };
          if (def.hitDamage) ctx.onDamage(worm, def.hitDamage, obj.ownerSlot);
          if (def.wormCollide && rand(ctx.rng, def.wormCollide) === 0) {
            if (def.wormExplode) doExplode = true;
            doRemove = true;
          }
        }
      }

      if (doExplode) {
        blowUpObject(ctx, obj, def);
        break;
      }
      if (doRemove) {
        obj.active = false;
        break;
      }
    } while (def.shotType === SHOT_LASER && (iter < 8 || def.id === 28));
  }
}

function applyBounce(ctx: ProjectileSimContext, obj: WObject, def: WeaponDef): void {
  if (def.bounce <= 0) return;
  const t = ctx.terrain;
  const ipos = { x: ftoi(obj.pos.x), y: ftoi(obj.pos.y) };
  const inew = { x: ftoi(obj.pos.x + obj.vel.x), y: ftoi(obj.pos.y + obj.vel.y) };
  if (inew.x < 0 || inew.x >= t.width || dirtRock(t, inew.x, ipos.y)) {
    if (def.bounce !== 100) {
      obj.vel.x = (-obj.vel.x * def.bounce) / 100;
      obj.vel.y = (obj.vel.y * 4) / 5;
    } else obj.vel.x = -obj.vel.x;
  }
  if (inew.y < 0 || inew.y >= t.height || dirtRock(t, ipos.x, inew.y)) {
    if (def.bounce !== 100) {
      obj.vel.y = (-obj.vel.y * def.bounce) / 100;
      obj.vel.x = (obj.vel.x * 4) / 5;
    } else obj.vel.y = -obj.vel.y;
  }
}

export function laserHitscan(
  ctx: ProjectileSimContext,
  def: WeaponDef,
  start: { x: number; y: number },
  angle: number,
  ownerSlot: number,
): void {
  let px = start.x;
  let py = start.y;
  const dir = cosSinTable[angle & 127];
  const steps = def.shotType === SHOT_LASER ? 8 : 400;
  for (let i = 0; i < steps; i++) {
    px += dir.x >> 12;
    py += dir.y >> 12;
    const ix = ftoi(px);
    const iy = ftoi(py);
  const t = ctx.terrain;
    if (ix < 0 || iy < 0 || ix >= t.width || iy >= t.height) break;
    if (!t.isBg(ix, iy)) break;
    for (const worm of ctx.worms) {
      if (worm.slot === ownerSlot) continue;
      if (checkWormSpriteHit(worm, ix, iy, def.detectDistance)) {
        if (def.hitDamage) ctx.onDamage(worm, def.hitDamage, ownerSlot);
        const onExp = "createOnExp" in def ? (def.createOnExp as number) : -1;
        if (def.wormExplode && onExp >= 0) {
          ctx.spawnExplosion(onExp, ix, iy, ownerSlot);
        }
        return;
      }
    }
  }
}