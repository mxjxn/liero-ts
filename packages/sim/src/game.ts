import { computeChecksum } from "./checksum.js";
import {
  DISCONNECT_TICKS,
  MAP_HEIGHT,
  MAP_WIDTH,
  MAX_SOBJECTS,
  MAX_WOBJECTS,
  C,
} from "./constants.js";
import { ftoi, fvec, fvecAdd, itof } from "./fixed.js";
import { generateDirtMap } from "./mapgen.js";
import { BG_MATERIAL, DIRT_MATERIAL, isRock } from "./material.js";
import { createRng, rand, type RngState } from "./rng.js";
import {
  allocPool,
  createSObjectPool,
  createWObjectPool,
  WObjKind,
  type SObject,
  type WObject,
} from "./objects.js";
import { processNinjaRopeSim, processNinjaRopeTasks } from "./rope.js";
import { Terrain } from "./terrain.js";
import { cosSinTable } from "./trig.js";
import { Input } from "./input.js";
import {
  calculateReactionForce,
  createWorm,
  initWormWeapons,
  pressed,
  pressedOnce,
  processWormPhysics,
  wormCanAct,
  wormBodyHit,
  applyWormInputEdges,
  type WormState,
} from "./worm.js";
import {
  DEFAULT_WEAPONS,
  ShotType,
  WeaponId,
  type WeaponDef,
} from "./weapons.js";

export interface PlayerConfig {
  slot: number;
  team: number;
  color: number;
  loadout?: WeaponId[];
}

export interface MatchConfig {
  seed: number;
  players: PlayerConfig[];
}

export interface SimEvent {
  type: string;
  slot?: number;
  x?: number;
  y?: number;
}

export interface GameState {
  tick: number;
  rng: RngState;
  terrain: Terrain;
  worms: WormState[];
  wobjects: WObject[];
  sobjects: SObject[];
  weapons: WeaponDef[];
}

const DEFAULT_LOADOUT: WeaponId[] = [
  WeaponId.Gauss,
  WeaponId.Chaingun,
  WeaponId.Bazooka,
  WeaponId.Grenade,
  WeaponId.Dirtball,
];

export function createMatch(config: MatchConfig): GameState {
  const rng = createRng(config.seed >>> 0);
  const terrain = new Terrain();
  generateDirtMap(terrain, rng);
  terrain.dirtyList = [];

  const worms = config.players.map((p) => {
    const loadout = p.loadout ?? DEFAULT_LOADOUT;
    const w = createWorm(p.slot, p.team, p.color, loadout);
    w.pos = fvec(itof(80 + p.slot * 60), itof(60));
    initWormWeapons(w, DEFAULT_WEAPONS);
    return w;
  });

  return {
    tick: 0,
    rng,
    terrain,
    worms,
    wobjects: createWObjectPool(MAX_WOBJECTS),
    sobjects: createSObjectPool(MAX_SOBJECTS),
    weapons: DEFAULT_WEAPONS,
  };
}

export function setPlayerConnected(state: GameState, slot: number, connected: boolean): void {
  const w = state.worms[slot];
  if (!w) return;
  if (connected && !w.connected) {
    w.connected = true;
    w.disconnectCountdown = 0;
  } else if (!connected && w.connected) {
    w.connected = false;
    w.disconnectCountdown = DISCONNECT_TICKS;
  }
}

function spawnExplosion(state: GameState, x: number, y: number, radius: number, ownerSlot: number): void {
  const s = allocPool(state.sobjects);
  if (s) {
    s.x = x;
    s.y = y;
    s.radius = radius;
    s.timer = 8;
    s.ownerSlot = ownerSlot;
  }
  destroyTerrainCircle(state, x, y, radius);
  damageWormsInRadius(state, x, y, radius, ownerSlot, radius * 3);
}

function destroyTerrainCircle(state: GameState, cx: number, cy: number, r: number): void {
  const r2 = r * r;
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) {
        const m = state.terrain.get(x, y);
        if (!isRock(m) && m !== BG_MATERIAL) {
          state.terrain.setPixel(x, y, BG_MATERIAL);
        } else if (!isRock(m)) {
          state.terrain.setPixel(x, y, BG_MATERIAL);
        }
      }
    }
  }
}

function placeDirtCircle(state: GameState, cx: number, cy: number, r: number): void {
  const r2 = r * r;
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r2 && state.terrain.isBg(x, y)) {
        state.terrain.setPixel(x, y, DIRT_MATERIAL);
      }
    }
  }
}

function damageWormsInRadius(
  state: GameState,
  cx: number,
  cy: number,
  radius: number,
  bySlot: number,
  maxDamage: number,
): void {
  for (const w of state.worms) {
    if (!w.visible) continue;
    const wx = ftoi(w.pos.x);
    const wy = ftoi(w.pos.y);
    const dx = wx - cx;
    const dy = wy - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist <= radius + 10) {
      const dmg = Math.max(1, Math.round(maxDamage * (1 - dist / (radius + 12))));
      applyDamage(state, w, dmg, bySlot);
    }
  }
}

function applyDamage(state: GameState, w: WormState, amount: number, bySlot: number): void {
  if (amount <= 0) return;
  w.health -= amount;
  if (w.health <= 0) {
    killWorm(state, w, bySlot);
  }
}

function killWorm(state: GameState, w: WormState, bySlot: number): void {
  w.visible = false;
  w.ninjarope.out = false;
  w.lives -= 1;
  w.killedTimer = C.KilledTimerInitial;
  w.health = w.maxHealth;
  if (bySlot >= 0 && bySlot !== w.slot) {
    state.worms[bySlot].kills += 1;
  }
}

function processDisconnects(state: GameState): void {
  for (const w of state.worms) {
    if (w.connected || w.eliminated) continue;
    if (w.disconnectCountdown > 0) {
      w.disconnectCountdown -= 1;
      if (w.disconnectCountdown <= 0) {
        w.eliminated = true;
        w.visible = false;
        w.ninjarope.out = false;
      }
    }
  }
}

function wormInputActive(w: WormState): boolean {
  return wormCanAct(w);
}

function processWorm(state: GameState, w: WormState, events: SimEvent[]): void {
  if (!wormInputActive(w) && w.visible) {
    if (w.killedTimer > 0) w.killedTimer--;
    if (w.killedTimer <= 0 && w.lives > 0) {
      w.visible = true;
      w.health = w.maxHealth;
    }
    return;
  }
  if (!wormInputActive(w)) return;

  const terrain = state.terrain;
  const width = MAP_WIDTH;
  const height = MAP_HEIGHT;

  let next = fvecAdd(w.pos, w.vel);
  let iNext = { x: ftoi(next.x), y: ftoi(next.y) };

  w.reacts.fill(0);
  for (let i = 0; i < 4; i++) {
    w.reacts[i] = calculateReactionForce(terrain, width, height, iNext.x, iNext.y, i);
    if (iNext.x < 4) w.reacts[3] += 5;
    else if (iNext.x > width - 5) w.reacts[1] += 5;
    if (iNext.y < 5) w.reacts[0] += 5;
    else if (iNext.y > height - 6) w.reacts[2] += 5;
  }

  processNinjaRopeTasks(w, state.worms);
  processAiming(w);
  processWeaponTimers(w);

  const def = DEFAULT_WEAPONS[w.weapons[w.currentWeapon].weaponIndex];
  const slot = w.weapons[w.currentWeapon];
  if (
    wormInputActive(w) &&
    pressed(w, Input.Fire) &&
    !pressed(w, Input.Change) &&
    slot.loadingLeft <= 0 &&
    slot.delayLeft <= 0
  ) {
    fireWeapon(state, w, def, events);
  }

  processWormPhysics(w, terrain, width, height);

  if (pressed(w, Input.Change)) {
    processWeaponChange(w);
  } else {
    w.keyChangePressed = false;
    if (wormInputActive(w)) processMovement(w);
  }
}

function processAiming(w: WormState): void {
  const up = pressed(w, Input.Up);
  const down = pressed(w, Input.Down);

  if (w.aimingSpeed !== 0) {
    w.aimingAngle = (w.aimingAngle + w.aimingSpeed) | 0;
    if (!up && !down) {
      w.aimingSpeed = Math.imul(w.aimingSpeed, C.AimFricMult) / C.AimFricDiv;
    }
    clampAim(w);
  }

  if (w.movable && (!w.ninjarope.out || !pressed(w, Input.Change))) {
    if (up) {
      if (w.direction === 0) {
        if (w.aimingSpeed < C.MaxAimVelLeft) w.aimingSpeed = (w.aimingSpeed + C.AimAccLeft) | 0;
      } else if (w.aimingSpeed > C.MaxAimVelRight) {
        w.aimingSpeed = (w.aimingSpeed - C.AimAccRight) | 0;
      }
    }
    if (down) {
      if (w.direction === 1) {
        if (w.aimingSpeed < C.MaxAimVelLeft) w.aimingSpeed = (w.aimingSpeed + C.AimAccLeft) | 0;
      } else if (w.aimingSpeed > C.MaxAimVelRight) {
        w.aimingSpeed = (w.aimingSpeed - C.AimAccRight) | 0;
      }
    }
  }
}

function clampAim(w: WormState): void {
  const a = ftoi(w.aimingAngle);
  if (w.direction === 1) {
    if (a > C.AimMaxRight) {
      w.aimingSpeed = 0;
      w.aimingAngle = itof(C.AimMaxRight);
    }
    if (a < C.AimMinRight) {
      w.aimingSpeed = 0;
      w.aimingAngle = itof(C.AimMinRight);
    }
  } else {
    if (a < C.AimMaxLeft) {
      w.aimingSpeed = 0;
      w.aimingAngle = itof(C.AimMaxLeft);
    }
    if (a > C.AimMinLeft) {
      w.aimingSpeed = 0;
      w.aimingAngle = itof(C.AimMinLeft);
    }
  }
}

function processMovement(w: WormState): void {
  if (!w.movable) return;
  const left = pressed(w, Input.Left);
  const right = pressed(w, Input.Right);

  if (left && !right) {
    if (w.vel.x > C.MaxVelLeft) w.vel.x = (w.vel.x - C.WalkVelLeft) | 0;
    if (w.direction !== 0) {
      w.aimingSpeed = 0;
      if (w.aimingAngle >= itof(64)) w.aimingAngle = (itof(128) - w.aimingAngle) | 0;
      w.direction = 0;
    }
    w.animate = true;
  }
  if (!left && right) {
    if (w.vel.x < C.MaxVelRight) w.vel.x = (w.vel.x + C.WalkVelRight) | 0;
    if (w.direction !== 1) {
      w.aimingSpeed = 0;
      if (w.aimingAngle <= itof(64)) w.aimingAngle = (itof(128) - w.aimingAngle) | 0;
      w.direction = 1;
    }
    w.animate = true;
  }
  if (!left && !right) w.animate = false;
}

function processWeaponChange(w: WormState): void {
  if (!w.keyChangePressed) {
    w.keyChangePressed = true;
  }
  if (pressedOnce(w, Input.Left)) {
    w.currentWeapon = (w.currentWeapon - 1 + w.weapons.length) % w.weapons.length;
  }
  if (pressedOnce(w, Input.Right)) {
    w.currentWeapon = (w.currentWeapon + 1) % w.weapons.length;
  }
}

function processWeaponTimers(w: WormState): void {
  for (const ws of w.weapons) {
    if (ws.delayLeft > 0) ws.delayLeft--;
    const def = DEFAULT_WEAPONS[ws.weaponIndex];
    if (ws.ammo <= 0 && ws.loadingLeft <= 0) {
      ws.loadingLeft = def.delay * 3;
      ws.ammo = def.ammo;
    }
    if (ws.loadingLeft > 0) ws.loadingLeft--;
  }
}

function fireWeapon(state: GameState, w: WormState, def: WeaponDef, events: SimEvent[]): void {
  const ws = w.weapons[w.currentWeapon];
  ws.ammo--;
  ws.delayLeft = def.delay;

  const ang = ftoi(w.aimingAngle) & 127;
  const dir = cosSinTable[ang];
  let speed = def.speed;
  let firingVel = fvec(0, 0);
  if (def.affectByWorm) {
    speed = Math.max(speed, 100);
    firingVel = fvec((w.vel.x * 100) / speed, (w.vel.y * 100) / speed);
  }

  const muzzle = fvecAdd(
    fvecAdd(fvec(dir.x * (def.detectDistance + 5), dir.y * (def.detectDistance + 5)), w.pos),
    fvec(0, -itof(1)),
  );

  w.vel.x = (w.vel.x - Math.imul(dir.x, def.recoil) / 100) | 0;
  w.vel.y = (w.vel.y - Math.imul(dir.y, def.recoil) / 100) | 0;

  if (def.shotType === ShotType.Hitscan) {
    hitscan(state, w, def, muzzle, dir, events);
  } else {
    for (let i = 0; i < def.parts; i++) {
      spawnProjectile(state, w, def, muzzle, dir, speed, firingVel);
    }
  }
  events.push({ type: "fire", slot: w.slot, x: ftoi(muzzle.x), y: ftoi(muzzle.y) });
}

function hitscan(
  state: GameState,
  w: WormState,
  def: WeaponDef,
  start: { x: number; y: number },
  dir: { x: number; y: number },
  _events: SimEvent[],
): void {
  let px = start.x;
  let py = start.y;
  for (let step = 0; step < 400; step++) {
    px += dir.x >> 12;
    py += dir.y >> 12;
    const ix = ftoi(px);
    const iy = ftoi(py);
    if (ix < 0 || iy < 0 || ix >= MAP_WIDTH || iy >= MAP_HEIGHT) break;
    if (!state.terrain.isBg(ix, iy)) break;
    for (const other of state.worms) {
      if (other.slot !== w.slot && wormBodyHit(other, ix, iy, 0)) {
        applyDamage(state, other, def.damage, w.slot);
        return;
      }
    }
  }
}

function spawnProjectile(
  state: GameState,
  w: WormState,
  def: WeaponDef,
  muzzle: { x: number; y: number },
  dir: { x: number; y: number },
  speed: number,
  wormVel: { x: number; y: number },
): void {
  const obj = allocPool(state.wobjects);
  if (!obj) return;
  obj.active = true;
  obj.ownerSlot = w.slot;
  obj.weaponId = def.id;
  obj.pos = { x: muzzle.x, y: muzzle.y };
  const vx = ((dir.x / 65536) * speed + ftoi(wormVel.x)) | 0;
  const vy = ((dir.y / 65536) * speed + ftoi(wormVel.y)) | 0;
  obj.vel = { x: itof(vx), y: itof(vy) };
  obj.angle = ftoi(w.aimingAngle);
  obj.damage = def.damage;
  obj.explodeRadius = def.explodeRadius;
  obj.dirtRadius = def.dirtRadius;
  obj.fuse = def.timeToExplo > 0 ? def.timeToExplo + (rand(state.rng, def.timeToExploV) | 0) : 0;
  obj.kind =
    def.shotType === ShotType.Dirt
      ? WObjKind.Dirtball
      : def.shotType === ShotType.Lob
        ? WObjKind.Grenade
        : def.explodeRadius > 0
          ? WObjKind.Rocket
          : WObjKind.Bullet;
}

function processWObjects(state: GameState, events: SimEvent[]): void {
  for (const obj of state.wobjects) {
    if (!obj.active) continue;
    const def = DEFAULT_WEAPONS[obj.weaponId];
    obj.vel.y = (obj.vel.y + itof(def.gravity)) | 0;
    obj.pos = fvecAdd(obj.pos, obj.vel);

    const ix = ftoi(obj.pos.x);
    const iy = ftoi(obj.pos.y);

    if (obj.fuse > 0) {
      obj.fuse--;
      if (obj.fuse <= 0) {
        detonateObject(state, obj, events);
        continue;
      }
    }

    let hit = false;
    if (ix < 0 || iy < 0 || ix >= MAP_WIDTH || iy >= MAP_HEIGHT) {
      hit = obj.kind !== WObjKind.Bullet;
    } else if (!state.terrain.isBg(ix, iy)) {
      hit = true;
    } else {
      for (const w of state.worms) {
        if (wormBodyHit(w, ix, iy, 2)) {
          if (obj.kind === WObjKind.Bullet) {
            applyDamage(state, w, obj.damage, obj.ownerSlot);
            obj.active = false;
          } else {
            hit = true;
          }
          break;
        }
      }
    }

    if (hit) {
      detonateObject(state, obj, events);
    }
  }
}

function detonateObject(state: GameState, obj: WObject, events: SimEvent[]): void {
  const ix = ftoi(obj.pos.x);
  const iy = ftoi(obj.pos.y);
  if (obj.kind === WObjKind.Dirtball) {
    placeDirtCircle(state, ix, iy, obj.dirtRadius);
    events.push({ type: "dirt", x: ix, y: iy });
  } else if (obj.explodeRadius > 0) {
    spawnExplosion(state, ix, iy, obj.explodeRadius, obj.ownerSlot);
    events.push({ type: "explode", x: ix, y: iy });
  }
  obj.active = false;
}

function processSObjects(state: GameState): void {
  for (const s of state.sobjects) {
    if (!s.active) continue;
    s.timer--;
    if (s.timer <= 0) s.active = false;
  }
}

export interface TickResult {
  checksum: number;
  events: SimEvent[];
}

/** Advance one simulation tick (70 Hz). */
export function tick(state: GameState, inputs: Uint8Array): TickResult {
  const events: SimEvent[] = [];

  for (let i = 0; i < state.worms.length; i++) {
    const w = state.worms[i];
    applyWormInputEdges(w, inputs[i] ?? 0);
    if (!w.connected && !w.eliminated && w.disconnectCountdown > 0) {
      inputs[i] = 0;
      w.controlCur = 0;
    }
  }

  processDisconnects(state);
  processWObjects(state, events);
  processSObjects(state);

  state.tick++;

  for (const w of state.worms) {
    processWorm(state, w, events);
  }

  for (const w of state.worms) {
    if (w.visible) processNinjaRopeSim(w, state.worms, state.terrain);
  }

  for (const w of state.worms) {
    w.controlPrev = w.controlCur;
  }

  return { checksum: computeChecksum(state), events };
}

export function runTicks(state: GameState, inputFrames: Uint8Array[], playerCount: number): number[] {
  const sums: number[] = [];
  for (let t = 0; t < inputFrames.length; t++) {
    const frame = inputFrames[t];
    const inputs = new Uint8Array(playerCount);
    inputs.set(frame.subarray(0, playerCount));
    sums.push(tick(state, inputs).checksum);
  }
  return sums;
}

export { computeChecksum };