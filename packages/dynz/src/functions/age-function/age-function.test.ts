import { describe, expect, it } from "vitest";
import { greaterThanFunction } from "../greater-than-function";
import { lowerThanOrEqualFunction } from "../lower-than-or-equal-function";
import { ageFunction } from ".";

describe("age function", () => {
  it("counts whole years from a Date or an RFC 3339 string", () => {
    const tenYearsAgo = new Date();
    tenYearsAgo.setFullYear(tenYearsAgo.getFullYear() - 10);

    expect(ageFunction(tenYearsAgo)).toBe(10);
    expect(ageFunction(tenYearsAgo.toISOString())).toBe(10);
  });

  it.each([undefined, null, "", "not a date", "2024-03-01T12:00"])("has no value for %j", (value) => {
    expect(ageFunction(value as never)).toBeUndefined();
  });

  it("makes a comparison unknown, not false, when there is no birth date", () => {
    expect(lowerThanOrEqualFunction(ageFunction(undefined), 21)).toBeUndefined();
    expect(greaterThanFunction(ageFunction(""), 18)).toBeUndefined();
  });
});
