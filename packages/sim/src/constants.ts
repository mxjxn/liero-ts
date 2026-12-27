/** Physics constants from OpenLiero `data/TC/openliero/tc.cfg` [constants]. */

export const MAP_WIDTH = 504;
export const MAP_HEIGHT = 350;
export const TICK_RATE = 70;
export const DISCONNECT_TICKS = 10 * TICK_RATE;

export const C = {
  NRInitialLength: 4000,
  NRAttachLength: 450,
  MinBounceUp: -53248,
  MinBounceDown: 53248,
  MinBounceLeft: -53248,
  MinBounceRight: 53248,
  WormGravity: 1500,
  WalkVelLeft: 3000,
  MaxVelLeft: -29184,
  WalkVelRight: 3000,
  MaxVelRight: 29184,
  JumpForce: 56064,
  MaxAimVelLeft: 70000,
  AimAccLeft: 4000,
  MaxAimVelRight: -70000,
  AimAccRight: 4000,
  NinjaropeGravity: 1000,
  NRMinLength: 170,
  NRMaxLength: 4000,
  WormFricMult: 89,
  WormFricDiv: 100,
  AimFricMult: 83,
  AimFricDiv: 100,
  NRThrowVelX: 2,
  NRThrowVelY: 2,
  NRForceShlX: 2,
  NRForceDivX: 3,
  NRForceShlY: 2,
  NRForceDivY: 3,
  NRForceLenShl: 4,
  AimMaxRight: 116,
  AimMinRight: 64,
  AimMaxLeft: 12,
  AimMinLeft: 64,
  NRPullVel: 24,
  NRReleaseVel: 24,
  WormSpawnRectX: 5,
  WormSpawnRectY: 5,
  WormSpawnRectW: 494,
  WormSpawnRectH: 340,
  KilledTimerInitial: 150,
} as const;

export const MAX_WORMS = 16;
export const NUM_WEAPON_SLOTS = 5;
export const MAX_WOBJECTS = 200;
export const MAX_SOBJECTS = 100;
export const MAX_NOBJECTS = 300;