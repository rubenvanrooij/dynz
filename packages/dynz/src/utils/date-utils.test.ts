import { describe, expect, it } from "vitest";
import { toComparable, toDate } from "./date-utils";

const d = (iso: string) => new Date(iso);

describe("toDate", () => {
  it("reads only RFC 3339 strings", () => {
    expect(toDate("2026-03-15")).toEqual(d("2026-03-15T00:00:00Z"));
    expect(toDate("2026-03-15T10:00:00")).toBeUndefined();
    expect(toDate("2026-02-30")).toBeUndefined();
    expect(toDate("03/15/2026")).toBeUndefined();
  });

  it("accepts Dates, ISO strings and epoch milliseconds", () => {
    expect(toDate(d("2026-03-15T10:00:00Z"))).toEqual(d("2026-03-15T10:00:00Z"));
    expect(toDate("2026-03-15T10:00:00Z")).toEqual(d("2026-03-15T10:00:00Z"));
    expect(toDate(0)).toEqual(d("1970-01-01T00:00:00Z"));
  });

  it("returns undefined for values that are not a valid date", () => {
    expect(toDate(undefined)).toBeUndefined();
    expect(toDate(null)).toBeUndefined();
    expect(toDate("not a date")).toBeUndefined();
    expect(toDate(true)).toBeUndefined();
  });
});

describe("toComparable", () => {
  it("compares Dates and RFC 3339 strings by instant", () => {
    expect(toComparable(d("2026-03-15T10:00:00Z"))).toBe(Date.UTC(2026, 2, 15, 10));
    expect(toComparable("2026-03-15T11:00:00+01:00")).toBe(Date.UTC(2026, 2, 15, 10));
  });

  it("falls back to a number for anything else", () => {
    expect(toComparable(5)).toBe(5);
    expect(toComparable("5")).toBe(5);
    expect(toComparable("2026-03-15T10:00")).toBeNaN();
  });
});
