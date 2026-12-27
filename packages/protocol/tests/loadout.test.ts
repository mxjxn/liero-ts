import { describe, expect, it } from "vitest";
import { validateLoadout } from "../src/loadout.js";

describe("validateLoadout", () => {
  it("accepts default five", () => {
    expect(validateLoadout([0, 1, 2, 3, 4])).toBeNull();
  });

  it("rejects duplicates", () => {
    expect(validateLoadout([0, 0, 2, 3, 4])).toMatch(/Duplicate/);
  });

  it("rejects wrong length", () => {
    expect(validateLoadout([0, 1, 2])).toMatch(/exactly/);
  });
});