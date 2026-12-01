import { describe, expect, it } from "vitest";
import { isDeepEqualValue, isEqualValue } from "./is-equal-value";

const d = (iso: string) => new Date(iso);

describe("isEqualValue", () => {
  it("compares dates by instant", () => {
    expect(isEqualValue(d("2026-03-01T00:00:00Z"), d("2026-03-01T00:00:00Z"))).toBe(true);
    expect(isEqualValue(d("2026-03-01T00:00:00Z"), d("2026-03-01T00:00:01Z"))).toBe(false);
  });

  it("compares a date with its ISO string (e.g. after serialize())", () => {
    expect(isEqualValue(d("2026-03-01T00:00:00Z"), "2026-03-01T00:00:00.000Z")).toBe(true);
    expect(isEqualValue(d("2026-03-01T00:00:00Z"), undefined)).toBe(false);
  });

  it("compares other values by identity", () => {
    expect(isEqualValue("a", "a")).toBe(true);
    expect(isEqualValue(1, "1")).toBe(false);
    expect(isEqualValue(undefined, undefined)).toBe(true);
  });
});

describe("isDeepEqualValue", () => {
  it("ignores object member order", () => {
    expect(isDeepEqualValue({ x: 1, y: { a: 1, b: 2 } }, { y: { b: 2, a: 1 }, x: 1 })).toBe(true);
  });

  it("detects changed, added and removed members", () => {
    expect(isDeepEqualValue({ x: 1, y: 2 }, { x: 1, y: 3 })).toBe(false);
    expect(isDeepEqualValue({ x: 1 }, { x: 1, y: 2 })).toBe(false);
    expect(isDeepEqualValue({ x: 1, y: 2 }, { x: 1 })).toBe(false);
  });

  it("ignores members whose value is undefined, like JSON", () => {
    expect(isDeepEqualValue({ a: undefined }, {})).toBe(true);
    expect(isDeepEqualValue({ a: undefined, b: 1 }, { b: 1 })).toBe(true);
    expect(isDeepEqualValue({ a: null }, {})).toBe(false);
  });

  it("compares arrays element by element, in order", () => {
    expect(isDeepEqualValue([1, { a: 1, b: 2 }], [1, { b: 2, a: 1 }])).toBe(true);
    expect(isDeepEqualValue([1, 2], [2, 1])).toBe(false);
    expect(isDeepEqualValue([1, 2], [1, 2, 3])).toBe(false);
  });

  it("does not treat arrays, objects, dates and primitives as equal to each other", () => {
    expect(isDeepEqualValue([], {})).toBe(false);
    expect(isDeepEqualValue({}, [])).toBe(false);
    expect(isDeepEqualValue({}, d("2026-03-01T00:00:00Z"))).toBe(false);
    expect(isDeepEqualValue(d("2026-03-01T00:00:00Z"), {})).toBe(false);
    expect(isDeepEqualValue({}, null)).toBe(false);
    expect(isDeepEqualValue(null, {})).toBe(false);
    expect(isDeepEqualValue([], undefined)).toBe(false);
  });

  it("compares dates by instant, also nested", () => {
    expect(isDeepEqualValue(d("2026-03-01T00:00:00Z"), d("2026-03-01T01:00:00+01:00"))).toBe(true);
    expect(isDeepEqualValue({ at: d("2026-03-01T00:00:00Z") }, { at: d("2026-03-01T00:00:01Z") })).toBe(false);
  });

  it("compares primitives by identity, with NaN equal to NaN", () => {
    expect(isDeepEqualValue("a", "a")).toBe(true);
    expect(isDeepEqualValue(1, "1")).toBe(false);
    expect(isDeepEqualValue(null, undefined)).toBe(false);
    expect(isDeepEqualValue(Number.NaN, Number.NaN)).toBe(true);
    expect(isDeepEqualValue(Number.NaN, 0)).toBe(false);
  });
});
