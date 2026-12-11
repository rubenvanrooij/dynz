import { describe, expect, it } from "vitest";
import { expr, gte, lowercase, object, ref, size, string, trim, validate } from "../../index";
import type { ValueType } from "../../types";
import { trimFunction } from "./index";

describe("trim function", () => {
  it("builds a serializable node", () => {
    expect(trim(ref("name"))).toEqual({ type: "trim", value: ref("name") });
  });

  it("wraps a literal string in a static value", () => {
    expect(trim(" a ")).toEqual({ type: "trim", value: { type: "st", value: " a " } });
  });

  it("rejects a value that is blank after trimming", async () => {
    const schema = object({
      name: string().satisfies(gte(size(trim(ref("name"))), 1)),
    });

    expect((await validate(schema, undefined, { name: " \t " })).success).toBe(false);
    expect((await validate(schema, undefined, { name: " a " })).success).toBe(true);
  });

  it("trims a rule parameter", async () => {
    const schema = object({
      code: string().optional(),
      confirmCode: string().equals(trim(ref("code"))),
    });

    expect((await validate(schema, undefined, { code: " abc ", confirmCode: "abc" })).success).toBe(true);
    expect((await validate(schema, undefined, { code: " abd ", confirmCode: "abc" })).success).toBe(false);
  });

  it("lets a rule pass when the referenced field is empty", async () => {
    const schema = object({
      code: string().optional(),
      confirmCode: string().equals(trim(ref("code"))),
    });

    expect((await validate(schema, undefined, { confirmCode: "abc" })).success).toBe(true);
  });

  it("composes with other transformers in an expression field", async () => {
    const schema = object({
      email: string(),
      normalizedEmail: expr(trim(lowercase(ref("email")))),
    });

    expect(await validate(schema, undefined, { email: "  Jan@Example.COM\n" })).toEqual({
      success: true,
      values: { email: "  Jan@Example.COM\n", normalizedEmail: "jan@example.com" },
    });
  });
});

describe("trimFunction", () => {
  it.each([
    ["space", " abc "],
    ["tab", "\tabc\t"],
    ["line feed", "\nabc\n"],
    ["vertical tab", "\vabc\v"],
    ["form feed", "\fabc\f"],
    ["carriage return", "\rabc\r"],
  ])("strips a leading and trailing %s", (_, value) => {
    expect(trimFunction(value)).toBe("abc");
  });

  it("keeps whitespace inside the value", () => {
    expect(trimFunction("  John \t Doe  ")).toBe("John \t Doe");
  });

  it("returns an empty string for a value that is only whitespace", () => {
    expect(trimFunction(" \t\r\n ")).toBe("");
  });

  it.each([
    ["no-break space", "  abc  ", " abc "],
    ["em space", "  abc  ", " abc "],
    ["byte order mark", " ﻿abc﻿ ", "﻿abc﻿"],
  ])("does not strip a %s", (_, value, expected) => {
    expect(trimFunction(value)).toBe(expected);
  });

  it("converts numbers and booleans to a string", () => {
    expect(trimFunction(42)).toBe("42");
    expect(trimFunction(false)).toBe("false");
  });

  it.each<[string, ValueType | undefined]>([
    ["undefined", undefined],
    ["null", null],
    ["a date", new Date("2026-01-01T00:00:00Z")],
    ["an array", [" a "]],
    ["an object", { a: " a " }],
  ])("returns undefined for %s", (_, value) => {
    expect(trimFunction(value)).toBeUndefined();
  });
});
