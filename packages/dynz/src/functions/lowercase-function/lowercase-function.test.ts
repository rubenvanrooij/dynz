import { describe, expect, it } from "vitest";
import { eq, expr, lowercase, object, ref, string, validate } from "../../index";
import type { ValueType } from "../../types";
import { lowercaseFunction } from "./index";

describe("lowercase function", () => {
  it("builds a serializable node", () => {
    expect(lowercase(ref("email"))).toEqual({ type: "lowercase", value: ref("email") });
  });

  it("wraps a literal string in a static value", () => {
    expect(lowercase("ABC")).toEqual({ type: "lowercase", value: { type: "st", value: "ABC" } });
  });

  it("validates a confirmation field case-insensitively", async () => {
    const schema = object({
      email: string(),
      confirmEmail: string().satisfies(eq(lowercase(ref("confirmEmail")), lowercase(ref("email")))),
    });

    expect(
      (await validate(schema, undefined, { email: "Jan@Example.com", confirmEmail: "jan@example.COM" })).success
    ).toBe(true);
    expect(
      (await validate(schema, undefined, { email: "jan@example.com", confirmEmail: "piet@example.com" })).success
    ).toBe(false);
  });

  it("computes the value of an expression field", async () => {
    const schema = object({
      email: string(),
      normalizedEmail: expr(lowercase(ref("email"))),
    });

    expect(await validate(schema, undefined, { email: "Jan@Example.COM" })).toEqual({
      success: true,
      values: { email: "Jan@Example.COM", normalizedEmail: "jan@example.com" },
    });
  });
});

describe("lowercaseFunction", () => {
  it("lowercases a string", () => {
    expect(lowercaseFunction("Hello WORLD")).toBe("hello world");
  });

  it("lowercases non-ASCII letters", () => {
    expect(lowercaseFunction("ÄÖÜ")).toBe("äöü");
  });

  it("converts numbers and booleans to a string", () => {
    expect(lowercaseFunction(123)).toBe("123");
    expect(lowercaseFunction(true)).toBe("true");
  });

  it.each<[string, ValueType | undefined]>([
    ["undefined", undefined],
    ["null", null],
    ["a date", new Date("2026-01-01T00:00:00Z")],
    ["an array", ["A"]],
    ["an object", { a: "A" }],
  ])("returns undefined for %s", (_, value) => {
    expect(lowercaseFunction(value)).toBeUndefined();
  });
});
