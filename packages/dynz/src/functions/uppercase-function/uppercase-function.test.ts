import { describe, expect, it } from "vitest";
import { expr, object, ref, string, uppercase, validate } from "../../index";
import type { ValueType } from "../../types";
import { uppercaseFunction } from "./index";

describe("uppercase function", () => {
  it("builds a serializable node", () => {
    expect(uppercase(ref("postcode"))).toEqual({ type: "uppercase", value: ref("postcode") });
  });

  it("wraps a literal string in a static value", () => {
    expect(uppercase("abc")).toEqual({ type: "uppercase", value: { type: "st", value: "abc" } });
  });

  it("computes the value of an expression field", async () => {
    const schema = object({
      postcode: string(),
      normalizedPostcode: expr(uppercase(ref("postcode"))),
    });

    expect(await validate(schema, undefined, { postcode: "1234 ab" })).toEqual({
      success: true,
      values: { postcode: "1234 ab", normalizedPostcode: "1234 AB" },
    });
  });
});

describe("uppercaseFunction", () => {
  it("uppercases a string", () => {
    expect(uppercaseFunction("Hello world")).toBe("HELLO WORLD");
  });

  it("uppercases non-ASCII letters", () => {
    expect(uppercaseFunction("äöü")).toBe("ÄÖÜ");
  });

  it("can return a longer string than its input", () => {
    expect(uppercaseFunction("straße")).toBe("STRASSE");
  });

  it("converts numbers and booleans to a string", () => {
    expect(uppercaseFunction(1.5)).toBe("1.5");
    expect(uppercaseFunction(true)).toBe("TRUE");
  });

  it.each<[string, ValueType | undefined]>([
    ["undefined", undefined],
    ["null", null],
    ["a date", new Date("2026-01-01T00:00:00Z")],
    ["an array", ["a"]],
    ["an object", { a: "a" }],
  ])("returns undefined for %s", (_, value) => {
    expect(uppercaseFunction(value)).toBeUndefined();
  });
});
