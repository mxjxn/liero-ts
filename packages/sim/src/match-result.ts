import type { GameState } from "./game.js";

export interface MatchResult {
  finished: boolean;
  winnerSlots: number[];
  winnerTeams: number[];
}

function wormStillCompeting(w: GameState["worms"][number]): boolean {
  return !w.eliminated && w.lives > 0;
}

/** Last worm or last team with any lives wins (deterministic, no sim side-effects). */
export function computeMatchResult(state: GameState, teamMode: "ffa" | "teams"): MatchResult {
  const competing = state.worms.filter(wormStillCompeting);
  const empty: MatchResult = { finished: false, winnerSlots: [], winnerTeams: [] };
  if (competing.length === 0) return empty;

  if (teamMode === "ffa") {
    if (competing.length === 1) {
      const w = competing[0]!;
      return { finished: true, winnerSlots: [w.slot], winnerTeams: [w.team] };
    }
    return empty;
  }

  const teamsAlive = new Set(competing.map((w) => w.team));
  if (teamsAlive.size === 1) {
    const team = [...teamsAlive][0]!;
    const slots = competing.filter((w) => w.team === team).map((w) => w.slot);
    return { finished: true, winnerSlots: slots, winnerTeams: [team] };
  }
  return empty;
}