import { describe, expect, it } from "vitest";
import { createMatch, runTicks, tick, type MatchConfig } from "../src/game.js";
import { saveSnapshot, loadSnapshot } from "../src/snapshot.js";
import { WeaponId } from "../src/weapons.js";
import { Input, packInput } from "../src/input.js";
import { setPlayerConnected } from "../src/game.js";

const baseConfig: MatchConfig = {
  seed: 0xdecafbad,
  players: [
    { slot: 0, team: 0, color: 0xff4444 },
    { slot: 1, team: 1, color: 0x4444ff },
  ],
};

function frame(...bytes: number[]): Uint8Array {
  return new Uint8Array(bytes);
}

describe("determinism", () => {
  it("same seed and inputs produce identical checksums", () => {
    const inputs: Uint8Array[] = [];
    for (let t = 0; t < 200; t++) {
      const p0 = packInput([
        t % 40 < 20,
        false,
        t % 60 < 30,
        t % 60 >= 30,
        t % 17 === 0,
        false,
        t % 50 === 25,
      ]);
      const p1 = packInput([false, false, false, true, t % 23 === 0, false, false]);
      inputs.push(frame(p0, p1));
    }

    const a = createMatch(baseConfig);
    const b = createMatch(baseConfig);
    const sumsA = runTicks(a, inputs, 2);
    const sumsB = runTicks(b, inputs, 2);
    expect(sumsA).toEqual(sumsB);
    expect(sumsA[sumsA.length - 1]).not.toBe(0);
  });

  it("snapshot restore continues identically", () => {
    const state = createMatch({
      ...baseConfig,
      players: [
        {
          slot: 0,
          team: 0,
          color: 0xff0000,
          loadout: [
            WeaponId.Bazooka,
            WeaponId.Chaingun,
            WeaponId.Rifle,
            WeaponId.Grenade,
            WeaponId.Dirtball,
          ],
        },
      ],
    });
    const inputs: Uint8Array[] = [];
    for (let t = 0; t < 100; t++) {
      inputs.push(frame(packInput([false, false, true, false, t === 50, false, false])));
    }

    for (let t = 0; t < 50; t++) {
      tick(state, inputs[t]);
    }
    const snap = saveSnapshot(state);
    const checksumAt50 = tick(state, inputs[50]).checksum;

    const fork = createMatch({ ...baseConfig, players: [baseConfig.players[0]] });
    for (let t = 0; t < 50; t++) {
      tick(fork, inputs[t]);
    }
    loadSnapshot(fork, snap);
    const forkChecksum = tick(fork, inputs[50]).checksum;
    expect(forkChecksum).toBe(checksumAt50);

    for (let t = 51; t < 100; t++) {
      tick(state, inputs[t]);
      tick(fork, inputs[t]);
    }
    const finalA = tick(state, inputs[99]).checksum;
    const finalB = tick(fork, inputs[99]).checksum;
    expect(finalB).toBe(finalA);
  });

  it("disconnect countdown eliminates after 10 seconds of ticks", () => {
    const state = createMatch(baseConfig);
    setPlayerConnected(state, 0, false);
    expect(state.worms[0].disconnectCountdown).toBe(700);

    const noop = frame(0, 0);
    for (let i = 0; i < 699; i++) {
      tick(state, noop);
      expect(state.worms[0].eliminated).toBe(false);
    }
    tick(state, noop);
    expect(state.worms[0].eliminated).toBe(true);
  });
});