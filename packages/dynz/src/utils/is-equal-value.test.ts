import { describe, expect, it } from "vitest";
import { mask, plain } from "../private";
import { array, date, discriminatedUnion, number, object, string } from "../schemas";
import { isDeepEqualValue, isEqualValue, isSchemaValueEqual } from "./is-equal-value";

const d = (iso: string) => new Date(iso);

describe("isEqualValue", () => {
  it("matches a date against an RFC 3339 string for the same instant only", () => {
    expect(isEqualValue(d("2026-03-01T00:00:00Z"), "2026-03-01T01:00:00+01:00")).toBe(true);
    expect(isEqualValue(d("2026-03-03T00:00:00Z"), "2026-02-31")).toBe(false);
    expect(isEqualValue(d("2026-03-01T00:00:00Z"), "2026/03/01")).toBe(false);
  });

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

  it("treats holes in sparse arrays as undefined, regardless of side", () => {
    // biome-ignore lint/suspicious/noSparseArray: testing sparse arrays
    const sparse = [, 1];
    expect(isDeepEqualValue(sparse, [5, 1])).toBe(false);
    expect(isDeepEqualValue([5, 1], sparse)).toBe(false);
    expect(isDeepEqualValue(sparse, [undefined, 1])).toBe(true);
  });

  it("compares a date with its ISO string", () => {
    expect(isDeepEqualValue(d("2026-03-01T00:00:00Z"), "2026-03-01T00:00:00.000Z")).toBe(true);
    expect(isDeepEqualValue("2026-03-01T00:00:00.000Z", d("2026-03-01T00:00:00Z"))).toBe(true);
    expect(isDeepEqualValue(d("2026-03-01T00:00:00Z"), "2026-03-01T00:00:01.000Z")).toBe(false);
    expect(isDeepEqualValue(d("2026-03-01T00:00:00Z"), "2026-03-01")).toBe(false);
    expect(isDeepEqualValue(d("2026-03-01T00:00:00Z"), "Sun, 01 Mar 2026 00:00:00 GMT")).toBe(false);
    expect(isDeepEqualValue(new Date(0), 0)).toBe(false);
    expect(isDeepEqualValue(0, new Date(0))).toBe(false);
    expect(isDeepEqualValue(d("invalid"), "Invalid Date")).toBe(false);
  });

  it("handles invalid dates", () => {
    expect(isDeepEqualValue(d("invalid"), d("invalid"))).toBe(true);
    expect(isDeepEqualValue(d("invalid"), d("2026-03-01T00:00:00Z"))).toBe(false);
    expect(isDeepEqualValue(d("invalid"), {})).toBe(false);
    expect(isDeepEqualValue({}, d("invalid"))).toBe(false);
    expect(isDeepEqualValue(d("invalid"), null)).toBe(false);
  });

  it("compares non-plain objects by their JSON text", () => {
    expect(isDeepEqualValue(new URL("https://a.example/"), new URL("https://a.example/"))).toBe(true);
    expect(isDeepEqualValue(new URL("https://a.example/"), new URL("https://b.example/"))).toBe(false);
    expect(isDeepEqualValue(new URL("https://a.example/"), {})).toBe(false);
    expect(isDeepEqualValue({}, new URL("https://a.example/"))).toBe(false);
  });

  it("treats objects without a prototype as plain objects", () => {
    const bare = Object.assign(Object.create(null), { x: 1, y: 2 });
    expect(isDeepEqualValue(bare, { y: 2, x: 1 })).toBe(true);
    expect(isDeepEqualValue(bare, { x: 1, y: 3 })).toBe(false);
  });
});

describe("isSchemaValueEqual", () => {
  it("compares the values of a date schema by instant, whatever their spelling", () => {
    const schema = date();
    expect(isSchemaValueEqual(schema, "2024-03-01", "2024-03-01T00:00:00Z")).toBe(true);
    expect(isSchemaValueEqual(schema, "2024-03-01T00:00:00.000Z", "2024-03-01T01:00:00+01:00")).toBe(true);
    expect(isSchemaValueEqual(schema, "2024-03-01", d("2024-03-01T00:00:00Z"))).toBe(true);
    expect(isSchemaValueEqual(schema, "2024-03-01", "2024-03-02")).toBe(false);
    expect(isSchemaValueEqual(schema, d("2024-03-01T00:00:00Z"), "2024-03-01T00:00:01Z")).toBe(false);
  });

  it("compares a date value that is not RFC 3339 by its text", () => {
    expect(isSchemaValueEqual(date(), "2024/03/01", "2024/03/01")).toBe(true);
    expect(isSchemaValueEqual(date(), "2024/03/01", "2024-03-01")).toBe(false);
    expect(isSchemaValueEqual(date(), d("invalid"), d("invalid"))).toBe(true);
  });

  it("compares date-like text in a string schema by its text", () => {
    expect(isSchemaValueEqual(string(), "2024-03-01", "2024-03-01T00:00:00Z")).toBe(false);
  });

  it("compares array items with the item schema", () => {
    const schema = array(date());
    expect(isSchemaValueEqual(schema, ["2024-03-01"], [d("2024-03-01T00:00:00Z")])).toBe(true);
    expect(isSchemaValueEqual(schema, ["2024-03-01"], ["2024-03-01", "2024-03-02"])).toBe(false);
  });

  it("compares object members with their field schemas, in any order", () => {
    const schema = object({ start: date(), count: number() });
    expect(
      isSchemaValueEqual(schema, { start: "2024-03-01", count: 1 }, { count: 1, start: "2024-03-01T00:00:00Z" })
    ).toBe(true);
    expect(isSchemaValueEqual(schema, { start: "2024-03-01", count: 1 }, { start: "2024-03-01", count: 2 })).toBe(
      false
    );
    expect(isSchemaValueEqual(schema, { start: "2024-03-01" }, { start: "2024-03-01", extra: 1 })).toBe(false);
  });

  it("compares the members of a discriminated union with the matching member's schemas", () => {
    const schema = discriminatedUnion("kind", [
      { kind: "trip", start: date() },
      { kind: "note", text: string() },
    ]);
    expect(
      isSchemaValueEqual(schema, { kind: "trip", start: "2024-03-01" }, { kind: "trip", start: "2024-03-01T00:00:00Z" })
    ).toBe(true);
    expect(
      isSchemaValueEqual(schema, { kind: "trip", start: "2024-03-01" }, { kind: "note", start: "2024-03-01" })
    ).toBe(false);
  });

  it("compares plain private values by their value, and masked ones as they are", () => {
    const schema = date().setPrivate(true);
    expect(isSchemaValueEqual(schema, plain("2024-03-01"), plain("2024-03-01T00:00:00Z"))).toBe(true);
    expect(isSchemaValueEqual(schema, mask("2024-03-01"), plain("2024-03-01"))).toBe(false);
  });
});
