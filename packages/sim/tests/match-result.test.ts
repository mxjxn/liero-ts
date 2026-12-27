import { describe, expect, it } from "vitest";
import { createMatch, tick } from "../src/game.js";
import { computeMatchResult } from "../src/match-result.js";

describe("computeMatchResult", () => {
  it("detects ffa winner when one worm has lives left", () => {
    const state = createMatch({
      seed: 1,
      players: [
        { slot: 0, team: 0, color: 1 },
        { slot: 1, team: 1, color: 2 },
      ],
    });
    state.worms[1]!.lives = 0;
    state.worms[1]!.eliminated = true;
    const r = computeMatchResult(state, "ffa");
    expect(r.finished).toBe(true);
    expect(r.winnerSlots).toEqual([0]);
  });

  it("not finished while both competing", () => {
    const state = createMatch({
      seed: 1,
      players: [
        { slot: 0, team: 0, color: 1 },
        { slot: 1, team: 1, color: 2 },
      ],
    });
    tick(state, new Uint8Array([0, 0]));
    expect(computeMatchResult(state, "ffa").finished).toBe(false);
  });
});