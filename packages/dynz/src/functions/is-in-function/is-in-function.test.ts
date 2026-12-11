import { describe, expect, it } from "vitest";
import { isInFunction } from "./index";

describe("isInFunction", () => {
  const list = ["2024-06-14T00:00:00.000Z", "2024-06-15T00:00:00.000Z"];

  it("compares a date with the list by instant", () => {
    expect(isInFunction(new Date("2024-06-15T00:00:00Z"), list)).toBe(true);
    expect(isInFunction(new Date("2024-06-15T00:00:00Z"), [new Date("2024-06-15T00:00:00Z")])).toBe(true);
    expect(isInFunction("2024-06-15T00:00:00.000Z", [new Date("2024-06-15T02:00:00+02:00")])).toBe(true);
    expect(isInFunction(new Date("2024-06-16T00:00:00Z"), list)).toBe(false);
  });

  it("compares other values by identity", () => {
    expect(isInFunction("a", ["a", "b"])).toBe(true);
    expect(isInFunction(1, ["1"])).toBe(false);
  });

  it("returns false when the list is not an array or the value is missing", () => {
    expect(isInFunction(1, 1)).toBe(false);
    expect(isInFunction(undefined, [1])).toBe(false);
  });
});
