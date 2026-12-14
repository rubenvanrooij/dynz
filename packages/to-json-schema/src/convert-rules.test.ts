import { ref, v } from "dynz";
import { describe, expect, it, vi } from "vitest";
import { applyRule } from "./convert-rules";
import type { ConversionContext, JsonSchema } from "./types";

const ctx: ConversionContext = { path: "$", errorMode: "ignore", mode: "input", strict: false, unionKeyword: "oneOf" };

describe("applyRule", () => {
  it("maps min/max to minimum/maximum", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "min", min: v(5) }, "number", ctx);
    applyRule(jsonSchema, { type: "max", max: v(10) }, "number", ctx);

    expect(jsonSchema).toEqual({ minimum: 5, maximum: 10 });
  });

  it("maps min_length/max_length to minLength/maxLength", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "min_length", min: v(1) }, "string", ctx);
    applyRule(jsonSchema, { type: "max_length", max: v(50) }, "string", ctx);

    expect(jsonSchema).toEqual({ minLength: 1, maxLength: 50 });
  });

  it("maps min_length/max_length on an array schema to minItems/maxItems", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "min_length", min: v(1) }, "array", ctx);
    applyRule(jsonSchema, { type: "max_length", max: v(3) }, "array", ctx);

    expect(jsonSchema).toEqual({ minItems: 1, maxItems: 3 });
  });

  it("maps min_entries/max_entries (object key count) to minProperties/maxProperties", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "min_entries", min: v(1) }, "object", ctx);
    applyRule(jsonSchema, { type: "max_entries", max: v(3) }, "object", ctx);

    expect(jsonSchema).toEqual({ minProperties: 1, maxProperties: 3 });
  });

  it("emits nothing for max_precision, since multipleOf rejects valid decimals", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "max_precision", maxPrecision: v(2) }, "number", ctx);

    expect(jsonSchema).toEqual({});
  });

  it("reports max_precision as an issue: a warning in 'warn' mode, an error in 'throw' mode", () => {
    const rule = { type: "max_precision", maxPrecision: v(2) } as const;
    const message = `$: "max_precision" rule has no exact JSON Schema equivalent ("multipleOf" rejects valid decimals due to floating point).`;

    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    applyRule({}, rule, "number", { ...ctx, errorMode: "warn" });
    expect(warn.mock.calls).toEqual([[`[@dynz/to-json-schema] ${message}`]]);
    warn.mockRestore();

    expect(() => applyRule({}, rule, "number", { ...ctx, errorMode: "throw" })).toThrow(message);
  });

  it("maps a regex rule to an anchored ECMAScript pattern", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "regex", regex: "^[0-9]{5}." }, "string", ctx);

    expect(jsonSchema).toEqual({ pattern: "^(?:\\^[0-9]{5}[^\\n\\r])$" });

    const pattern = new RegExp(jsonSchema.pattern as string, "u");
    expect(pattern.test("^12345a")).toBe(true);
    expect(pattern.test("12345a")).toBe(false);
    expect(pattern.test("^12345a!")).toBe(false);
    expect(pattern.test("^12345\n")).toBe(false);
  });

  it("emits a pattern that matches like dynz with the u flag, for categories and astral characters", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "regex", regex: "\\p{Lu}." }, "string", ctx);

    const pattern = new RegExp(jsonSchema.pattern as string, "u");
    expect(pattern.test("É😀")).toBe(true);
    expect(pattern.test("é😀")).toBe(false);
    expect(pattern.test("É😀😀")).toBe(false);
  });

  it("reports an invalid I-Regexp pattern instead of emitting it", () => {
    const jsonSchema: JsonSchema = {};

    expect(() =>
      applyRule(jsonSchema, { type: "regex", regex: "\\d{5}" }, "string", { ...ctx, errorMode: "throw" })
    ).toThrow('"regex" rule pattern "\\d{5}" is not valid I-Regexp');
    expect(jsonSchema.pattern).toBeUndefined();
  });

  it("maps email to format", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "email" }, "string", ctx);

    expect(jsonSchema).toEqual({ format: "email" });
  });

  it("maps iso_date to the date format", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "iso_date" }, "string", ctx);

    expect(jsonSchema).toEqual({ format: "date" });
  });

  it("maps is_numeric to a numeric pattern", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "is_numeric" }, "string", ctx);

    expect(jsonSchema.pattern).toBe("^[+-]?\\d+(\\.\\d+)?$");
  });

  it("maps equals to const", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "equals", equals: v("admin") }, "string", ctx);

    expect(jsonSchema).toEqual({ const: "admin" });
  });

  it("maps not_equals to not/const", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "not_equals", notEquals: v("admin") }, "string", ctx);

    expect(jsonSchema).toEqual({ not: { const: "admin" } });
  });

  it("maps includes on a string schema to pattern", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "includes", includes: v("foo") }, "string", ctx);

    expect(jsonSchema).toEqual({ pattern: "foo" });
  });

  it("maps includes on an array schema to contains", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "includes", includes: v("admin") }, "array", ctx);

    expect(jsonSchema).toEqual({ contains: { const: "admin" } });
  });

  it("maps not_includes to a negated pattern/contains", () => {
    const stringSchema: JsonSchema = {};
    applyRule(stringSchema, { type: "not_includes", notIncludes: v("foo") }, "string", ctx);
    expect(stringSchema).toEqual({ not: { pattern: "foo" } });

    const arraySchema: JsonSchema = {};
    applyRule(arraySchema, { type: "not_includes", notIncludes: v("admin") }, "array", ctx);
    expect(arraySchema).toEqual({ not: { contains: { const: "admin" } } });
  });

  it("maps one_of to enum when every value is static", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "one_of", values: [v("a"), v("b")] }, "string", ctx);

    expect(jsonSchema).toEqual({ enum: ["a", "b"] });
  });

  it("skips one_of entirely when any value is not static", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "one_of", values: [v("a"), ref("other")] }, "string", ctx);

    expect(jsonSchema).toEqual({});
  });

  it("maps not_one_of to not/enum", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "not_one_of", values: [v(1), v(2)] }, "number", ctx);

    expect(jsonSchema).toEqual({ not: { enum: [1, 2] } });
  });

  it("maps a single static mime_type to contentMediaType", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "mime_type", mimeType: v("image/png") }, "file", ctx);

    expect(jsonSchema).toEqual({ contentMediaType: "image/png" });
  });

  it("skips mime_type with multiple values", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "mime_type", mimeType: v(["image/png", "image/jpeg"]) }, "file", ctx);

    expect(jsonSchema).toEqual({});
  });

  it("skips rules with no JSON Schema equivalent", () => {
    for (const rule of [
      { type: "min_date" as const, min: v(new Date()) },
      { type: "max_date" as const, max: v(new Date()) },
      { type: "before" as const, before: v(new Date()) },
      { type: "after" as const, after: v(new Date()) },
      { type: "min_size" as const, min: v(1) },
      { type: "max_size" as const, max: v(1) },
      { type: "custom" as const, name: "foo", params: {} },
      { type: "conditional" as const, cases: [] },
    ]) {
      const jsonSchema: JsonSchema = {};
      applyRule(jsonSchema, rule, "string", ctx);
      expect(jsonSchema).toEqual({});
    }
  });

  it("reports equals / not_equals on a date instead of emitting const", () => {
    for (const rule of [
      { type: "equals" as const, equals: v(new Date("2026-03-01T10:00:00Z")) },
      { type: "not_equals" as const, notEquals: v(new Date("2026-03-01T10:00:00Z")) },
    ]) {
      const jsonSchema: JsonSchema = {};

      expect(() => applyRule(jsonSchema, rule, "date", { ...ctx, errorMode: "throw" })).toThrow(
        `"${rule.type}" rule on a date has no JSON Schema equivalent`
      );
      expect(jsonSchema).toEqual({});
    }
  });

  it("keeps both constraints when two rules want the same keyword", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "regex", regex: "[A-Z].*" }, "string", ctx);
    applyRule(jsonSchema, { type: "regex", regex: ".*[0-9]" }, "string", ctx);

    // The second pattern would otherwise have silently overwritten the first.
    expect(jsonSchema).toEqual({
      pattern: "^(?:[A-Z][^\\n\\r]*)$",
      allOf: [{ pattern: "^(?:[^\\n\\r]*[0-9])$" }],
    });
  });

  it("moves a third writer of the same keyword into allOf as well", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "is_numeric" }, "string", ctx);
    applyRule(jsonSchema, { type: "regex", regex: "1.*" }, "string", ctx);
    applyRule(jsonSchema, { type: "includes", includes: v("2") }, "string", ctx);

    expect(jsonSchema).toEqual({
      pattern: "^[+-]?\\d+(\\.\\d+)?$",
      allOf: [{ pattern: "^(?:1[^\\n\\r]*)$" }, { pattern: "2" }],
    });
  });

  it("keeps both negations when not_includes and not_one_of are combined", () => {
    const jsonSchema: JsonSchema = {};
    applyRule(jsonSchema, { type: "not_includes", notIncludes: v("bad") }, "string", ctx);
    applyRule(jsonSchema, { type: "not_one_of", values: [v("nope")] }, "string", ctx);

    expect(jsonSchema).toEqual({
      not: { pattern: "bad" },
      allOf: [{ not: { enum: ["nope"] } }],
    });
  });

  it("intersects a one_of rule with an enum that is already present", () => {
    // An options schema has already written its own `enum` before the rules are applied.
    const jsonSchema: JsonSchema = { enum: ["a", "b", "c"], type: "string" };
    applyRule(jsonSchema, { type: "one_of", values: [v("a"), v("b")] }, "options", ctx);

    expect(jsonSchema).toEqual({
      enum: ["a", "b", "c"],
      type: "string",
      allOf: [{ enum: ["a", "b"] }],
    });
  });

  it("throws when errorMode is 'throw' and a rule value is not static", () => {
    expect(() => applyRule({}, { type: "min", min: ref("other") }, "number", { ...ctx, errorMode: "throw" })).toThrow();
  });

  it("does not throw or warn when errorMode is 'ignore'", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(() => applyRule({}, { type: "min", min: ref("other") }, "number", ctx)).not.toThrow();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
