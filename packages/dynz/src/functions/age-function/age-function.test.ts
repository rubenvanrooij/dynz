import { afterEach, describe, expect, it, vi } from "vitest";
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

  it("counts up to the given moment", () => {
    expect(ageFunction("2000-06-15", new Date("2018-06-14T23:59:59Z"))).toBe(17);
    expect(ageFunction("2000-06-15", new Date("2018-06-15T00:00:00Z"))).toBe(18);
  });

  it("counts a 29 February birthday from 1 March in a year without one", () => {
    expect(ageFunction("2008-02-29", new Date("2026-02-28T12:00:00Z"))).toBe(17);
    expect(ageFunction("2008-02-29", new Date("2026-03-01T00:00:00Z"))).toBe(18);
    expect(ageFunction("2008-02-29", new Date("2028-02-29T00:00:00Z"))).toBe(20);
  });

  describe("on the UTC calendar, whatever the machine's time zone", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    // EVO-63: born "2007-12-11" is 2007-12-11T00:00:00Z, which is 10 December in New York.
    it.each(["UTC", "America/New_York", "Pacific/Kiritimati"])("in %s", (timeZone) => {
      vi.stubEnv("TZ", timeZone);
      expect(ageFunction("2007-12-11", new Date("2025-12-10T23:59:59Z"))).toBe(17);
      expect(ageFunction("2007-12-11", new Date("2025-12-11T00:00:00Z"))).toBe(18);
      expect(ageFunction("2007-12-11T23:00:00-05:00", new Date("2025-12-11T23:59:59Z"))).toBe(17);
    });
  });

  it.each([undefined, null, "", "not a date", "2024-03-01T12:00"])("has no value for %j", (value) => {
    expect(ageFunction(value as never)).toBeUndefined();
  });

  it("makes a comparison unknown, not false, when there is no birth date", () => {
    expect(lowerThanOrEqualFunction(ageFunction(undefined), 21)).toBeUndefined();
    expect(greaterThanFunction(ageFunction(""), 18)).toBeUndefined();
  });
});
