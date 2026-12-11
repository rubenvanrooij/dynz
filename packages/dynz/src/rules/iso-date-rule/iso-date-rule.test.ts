import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { age, dateAdd, eq, gte, lte, object, ref, string, validate } from "../../index";
import { compileIRegexp, isIRegexp } from "../../utils/i-regexp";
import { buildIsoDateRule, ISO_DATE_PATTERN } from "./index";

describe("isoDate rule", () => {
  it("builds a rule with the iso_date type", () => {
    expect(buildIsoDateRule()).toEqual({ type: "iso_date" });
    expect(buildIsoDateRule("bad_date")).toEqual({ type: "iso_date", code: "bad_date" });
  });

  it("is added by string().isoDate()", () => {
    expect(string().isoDate().rules).toEqual([{ type: "iso_date" }]);
    expect(string().isoDate("bad_date").rules).toEqual([{ type: "iso_date", code: "bad_date" }]);
  });

  it.each(["2024-02-29", "2023-01-01", "2023-12-31", "0001-01-01", "9999-12-31"])("passes %j", async (value) => {
    expect(await validate(string().isoDate(), undefined, value)).toEqual({ success: true, values: value });
  });

  it.each([
    "2023-02-29",
    "2023-02-31",
    "2023-04-31",
    "2023-13-01",
    "2023-00-10",
    "2023-01-00",
    "20230101",
    "2023-1-01",
    "23-01-01",
    "2023-01-01T00:00:00Z",
    "2023-01-01t00:00:00+01:00",
    " 2023-01-01",
    "2023-01-01\n",
    "",
    "not a date",
  ])("fails %j with code iso_date", async (value) => {
    const result = await validate(string().isoDate(), undefined, value);

    expect(result.success).toBe(false);
    expect(!result.success && result.errors.map((error) => error.code)).toEqual(["iso_date"]);
  });

  it("uses a custom code when given", async () => {
    const result = await validate(string().isoDate("bad_date"), undefined, "2023-02-31");

    expect(!result.success && result.errors[0]?.customCode).toBe("bad_date");
  });

  it("can be applied conditionally with when()", async () => {
    const schema = object({
      kind: string(),
      value: string().when(eq(ref("kind"), "date"), (b) => b.isoDate()),
    });

    expect((await validate(schema, undefined, { kind: "date", value: "2023-02-31" })).success).toBe(false);
    expect((await validate(schema, undefined, { kind: "text", value: "2023-02-31" })).success).toBe(true);
  });
});

describe("ISO_DATE_PATTERN", () => {
  it("is a valid I-Regexp", () => {
    expect(isIRegexp(ISO_DATE_PATTERN)).toBe(true);
  });

  it("checks the shape only", () => {
    const pattern = compileIRegexp(ISO_DATE_PATTERN);

    expect(pattern.test("2023-02-31")).toBe(true);
    expect(pattern.test("20230231")).toBe(false);
    expect(pattern.test("2023-02-03T00:00:00Z")).toBe(false);
  });

  it("can be used with pattern()", async () => {
    expect((await validate(string().pattern(ISO_DATE_PATTERN), undefined, "2023-02-03")).success).toBe(true);
  });
});

describe("isoDate with date functions", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("checks an age with age()", async () => {
    const schema = object({
      birthdate: string()
        .isoDate()
        .satisfies(gte(age(ref("birthdate")), 18), "too_young"),
    });

    expect(await validate(schema, undefined, { birthdate: "2008-06-01" })).toEqual({
      success: true,
      values: { birthdate: "2008-06-01" },
    });

    const tooYoung = await validate(schema, undefined, { birthdate: "2008-07-01" });
    expect(!tooYoung.success && tooYoung.errors.map((error) => error.customCode)).toEqual(["too_young"]);

    // Without the rule, `age()` has no value for a day that doesn't exist and `satisfies` would pass.
    const invalid = await validate(schema, undefined, { birthdate: "2008-02-31" });
    expect(!invalid.success && invalid.errors.map((error) => error.code)).toEqual(["iso_date"]);
  });

  it("checks a range with dateAdd()", async () => {
    const schema = object({
      start: string().isoDate(),
      end: string()
        .isoDate()
        .satisfies(lte(ref("end"), dateAdd(ref("start"), 30, "day")), "too_far"),
    });

    expect((await validate(schema, undefined, { start: "2026-01-15", end: "2026-02-14" })).success).toBe(true);

    const tooFar = await validate(schema, undefined, { start: "2026-01-15", end: "2026-02-15" });
    expect(!tooFar.success && tooFar.errors.map((error) => error.customCode)).toEqual(["too_far"]);
  });
});
