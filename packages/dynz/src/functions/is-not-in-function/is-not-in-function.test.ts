import { describe, expect, it } from "vitest";
import { isNotInFunction } from "./index";

describe("isNotInFunction", () => {
  const list = ["2024-06-14T00:00:00.000Z", "2024-06-15T00:00:00.000Z"];

  it("compares a date with the list by instant", () => {
    expect(isNotInFunction(new Date("2024-06-15T00:00:00Z"), list)).toBe(false);
    expect(isNotInFunction(new Date("2024-06-15T00:00:00Z"), [new Date("2024-06-15T00:00:00Z")])).toBe(false);
    expect(isNotInFunction("2024-06-15T00:00:00.000Z", [new Date("2024-06-15T02:00:00+02:00")])).toBe(false);
    expect(isNotInFunction(new Date("2024-06-16T00:00:00Z"), list)).toBe(true);
  });

  it("compares other values by identity", () => {
    expect(isNotInFunction("a", ["a", "b"])).toBe(false);
    expect(isNotInFunction(1, ["1"])).toBe(true);
  });

  it("returns undefined when the list is not an array or the value is missing", () => {
    expect(isNotInFunction(1, 1)).toBe(undefined);
    expect(isNotInFunction(undefined, [1])).toBe(undefined);
  });
});
