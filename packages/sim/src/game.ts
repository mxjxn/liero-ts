import { computeChecksum } from "./checksum.js";
import { DISCONNECT_TICKS, MAP_HEIGHT, MAP_WIDTH, MAX_SOBJECTS, MAX_WOBJECTS, C } from "./constants.js";
import { processSObjectTimers, spawnSObjectExplosion } from "./explosion.js";
import { ftoi, fvec, fvecAdd, itof } from "./fixed.js";
import { generateRandomLevel } from "./level-random.js";
import { createSObjectPool, createWObjectPool, type SObject, type WObject } from "./objects.js";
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
  applyWormInputEdges,
  type WormState,
} from "./worm.js";
import { updateWormFrame } from "./worm-hit.js";
import {
  computedLoadingTime,
  DEFAULT_LOADOUT_INDICES,
  OPENLIERO_WEAPONS,
  SHOT_LASER,
  weaponById,
  type WeaponDef,
} from "./weapons.js";
import { createRng, type RngState } from "./rng.js";
import { fireWeaponProjectile, processAllWObjects, type ProjectileSimContext } from "./wobject-process.js";

export interface PlayerConfig {
  slot: number;
  team: number;
  color: number;
  loadout?: number[];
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
}

const DEFAULT_LOADOUT: number[] = [...DEFAULT_LOADOUT_INDICES];

export function createMatch(config: MatchConfig): GameState {
  const rng = createRng(config.seed >>> 0);
  const terrain = new Terrain();
  generateRandomLevel(terrain, rng);
  terrain.dirtyList = [];

  const worms = config.players.map((p) => {
    const loadout = p.loadout ?? DEFAULT_LOADOUT;
    const w = createWorm(p.slot, p.team, p.color, loadout);
    w.pos = fvec(itof(80 + p.slot * 60), itof(60));
    initWormWeapons(w, OPENLIERO_WEAPONS);
    return w;
  });

  return {
    tick: 0,
    rng,
    terrain,
    worms,
    wobjects: createWObjectPool(MAX_WOBJECTS),
    sobjects: createSObjectPool(MAX_SOBJECTS),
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
    state.worms[bySlot]!.kills += 1;
  }
}

function projectileCtx(state: GameState): ProjectileSimContext {
  return {
    tick: state.tick,
    rng: state.rng,
    terrain: state.terrain,
    worms: state.worms,
    wobjects: state.wobjects,
    onDamage: (worm, amount, bySlot) => applyDamage(state, worm, amount, bySlot),
    spawnExplosion: (typeId, x, y, ownerSlot) =>
      spawnSObjectExplosion(state, typeId, x, y, ownerSlot, (worm, amount, bySlot) =>
        applyDamage(state, worm, amount, bySlot),
      ),
  };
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
  updateWormFrame(w, state.tick);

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

  const weaponIndex = w.weapons[w.currentWeapon]!.weaponIndex;
  const def = weaponById(weaponIndex);
  const slot = w.weapons[w.currentWeapon]!;
  if (
    wormInputActive(w) &&
    pressed(w, Input.Fire) &&
    !pressed(w, Input.Change) &&
    slot.loadingLeft <= 0 &&
    slot.delayLeft <= 0 &&
    slot.ammo > 0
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
    const def = weaponById(ws.weaponIndex);
    if (ws.ammo <= 0 && ws.loadingLeft <= 0) {
      ws.loadingLeft = computedLoadingTime(def);
      ws.ammo = def.ammo;
    }
    if (ws.loadingLeft > 0) ws.loadingLeft--;
  }
}

function fireWeapon(state: GameState, w: WormState, def: WeaponDef, events: SimEvent[]): void {
  const ws = w.weapons[w.currentWeapon]!;
  ws.ammo--;
  ws.delayLeft = def.delay;

  const ang = ftoi(w.aimingAngle) & 127;
  const dir = cosSinTable[ang]!;
  let speed = def.speed;
  let wormVel = w.vel;
  if (def.affectByWorm) {
    if (speed < 100) speed = 100;
    wormVel = {
      x: Math.imul(w.vel.x, 100) / speed,
      y: Math.imul(w.vel.y, 100) / speed,
    };
  }

  const muzzle = fvecAdd(
    fvecAdd(
      fvec(Math.imul(dir.x, def.detectDistance + 5), Math.imul(dir.y, def.detectDistance + 5)),
      w.pos,
    ),
    fvec(0, -itof(1)),
  );

  w.vel.x = (w.vel.x - Math.imul(dir.x, def.recoil) / 100) | 0;
  w.vel.y = (w.vel.y - Math.imul(dir.y, def.recoil) / 100) | 0;

  const ctx = projectileCtx(state);
  fireWeaponProjectile(ctx, def, ang, wormVel, speed, muzzle, w.slot);

  if (def.shotType === SHOT_LASER) {
    processAllWObjects(ctx);
  }

  events.push({ type: "fire", slot: w.slot, x: ftoi(muzzle.x), y: ftoi(muzzle.y) });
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
  processAllWObjects(projectileCtx(state));
  processSObjectTimers(state);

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