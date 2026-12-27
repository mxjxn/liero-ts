import { C } from "./constants.js";
import { ftoi, fvecAdd } from "./fixed.js";
import { cosSinTable, vectorLength } from "./trig.js";
import type { Terrain } from "./terrain.js";
import { wormBodyHit, pressed, pressedOnce, type WormState } from "./worm.js";
import { Input } from "./input.js";

export function processNinjaRopeTasks(w: WormState, _worms: WormState[]): void {
  const rope = w.ninjarope;
  if (pressed(w, Input.Change)) {
    if (rope.out) {
      if (pressed(w, Input.Up)) rope.length = Math.max(rope.length - C.NRPullVel, C.NRMinLength);
      if (pressed(w, Input.Down)) rope.length = Math.min(rope.length + C.NRReleaseVel, C.NRMaxLength);
    }
    if (pressedOnce(w, Input.Jump)) {
      rope.out = true;
      rope.attached = false;
      rope.anchorSlot = -1;
      rope.pos = { ...w.pos };
      const ang = ftoi(w.aimingAngle) & 127;
      const dir = cosSinTable[ang];
      rope.vel = {
        x: dir.x << C.NRThrowVelX,
        y: dir.y << C.NRThrowVelY,
      };
      rope.length = C.NRInitialLength;
    }
  } else if (pressed(w, Input.Jump)) {
    rope.out = false;
    rope.attached = false;
    rope.anchorSlot = -1;
    const reacts = w.reacts;
    if (reacts[2] > 0 && w.ableToJump) {
      w.vel.y = (w.vel.y - C.JumpForce) | 0;
      w.ableToJump = false;
    }
  } else {
    w.ableToJump = true;
  }
}

export function processNinjaRopeSim(
  owner: WormState,
  worms: WormState[],
  terrain: Terrain,
): void {
  const rope = owner.ninjarope;
  if (!rope.out) return;

  rope.pos = fvecAdd(rope.pos, rope.vel);
  const ipx = ftoi(rope.pos.x);
  const ipy = ftoi(rope.pos.y);

  rope.anchorSlot = -1;
  for (const other of worms) {
    if (other.slot !== owner.slot && wormBodyHit(other, ipx, ipy, 1)) {
      rope.anchorSlot = other.slot;
      break;
    }
  }

  const diff = { x: rope.pos.x - owner.pos.x, y: rope.pos.y - owner.pos.y };
  const force = {
    x: (diff.x << C.NRForceShlX) / C.NRForceDivX,
    y: (diff.y << C.NRForceShlY) / C.NRForceDivY,
  };
  rope.curLen = (vectorLength(ftoi(diff.x), ftoi(diff.y)) + 1) << C.NRForceLenShl;

  const edgeHit =
    ipx <= 0 ||
    ipx >= terrain.width - 1 ||
    ipy <= 0 ||
    ipy >= terrain.height - 1 ||
    terrain.dirtRock(ipx, ipy);

  if (edgeHit) {
    if (!rope.attached) {
      rope.length = C.NRAttachLength;
      rope.attached = true;
    }
    rope.vel = { x: 0, y: 0 };
  } else if (rope.anchorSlot >= 0) {
    const anchor = worms[rope.anchorSlot];
    if (!rope.attached) {
      rope.length = C.NRAttachLength;
      rope.attached = true;
    }
    if (rope.curLen > rope.length && anchor) {
      anchor.vel.x = (anchor.vel.x - (force.x / rope.curLen) | 0) | 0;
      anchor.vel.y = (anchor.vel.y - (force.y / rope.curLen) | 0) | 0;
    }
    if (anchor) {
      rope.vel = { ...anchor.vel };
      rope.pos = { ...anchor.pos };
    }
  } else {
    rope.attached = false;
  }

  if (rope.attached) {
    if (rope.curLen > rope.length) {
      owner.vel.x = (owner.vel.x + (force.x / rope.curLen) | 0) | 0;
      owner.vel.y = (owner.vel.y + (force.y / rope.curLen) | 0) | 0;
    }
  } else {
    rope.vel.y = (rope.vel.y + C.NinjaropeGravity) | 0;
    if (rope.curLen > rope.length) {
      rope.vel.x = (rope.vel.x - (force.x / rope.curLen) | 0) | 0;
      rope.vel.y = (rope.vel.y - (force.y / rope.curLen) | 0) | 0;
    }
  }
}