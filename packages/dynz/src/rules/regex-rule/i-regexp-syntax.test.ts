import { describe, expect, it } from "vitest";
import { matches, matchesFunction } from "../../functions";
import { ref } from "../../reference";
import { object, string } from "../../schemas";
import { SchemaType } from "../../types";
import { validate } from "../../validate";
import { buildPatternRule, buildRegexRule, type RegexRule } from "./index";

const validateValue = (rule: RegexRule, value: string) =>
  validate({ type: SchemaType.OBJECT, fields: { field: { type: SchemaType.STRING, rules: [rule] } } }, undefined, {
    field: value,
  });

describe('regex rule with syntax "i-regexp"', () => {
  it("builds a rule with syntax i-regexp and no flags", () => {
    expect(buildPatternRule("[0-9]{5}", "zip")).toStrictEqual({
      type: "regex",
      regex: "[0-9]{5}",
      code: "zip",
      syntax: "i-regexp",
    });
  });

  it("matches the whole value", async () => {
    const rule = buildPatternRule("[0-9]{5}");

    expect((await validateValue(rule, "12345")).success).toBe(true);
    expect((await validateValue(rule, "123456")).success).toBe(false);
    expect((await validateValue(rule, "a12345")).success).toBe(false);
  });

  it("treats ^ as an ordinary character", async () => {
    const rule = buildPatternRule("^a");

    expect((await validateValue(rule, "^a")).success).toBe(true);
    expect((await validateValue(rule, "a")).success).toBe(false);
  });

  it("does not match a newline with .", async () => {
    expect((await validateValue(buildPatternRule("."), "\n")).success).toBe(false);
  });

  it("reports a regex error for a value that does not match", async () => {
    expect(await validateValue(buildPatternRule("[0-9]{5}"), "abc")).toEqual({
      success: false,
      errors: [
        expect.objectContaining({
          code: "regex",
          path: "$.field",
          message: "The value abc does not match the regex [0-9]{5}",
        }),
      ],
    });
  });

  it("rejects flags as a document error", async () => {
    const rule: RegexRule = { type: "regex", regex: "[a-z]+", flags: "i", syntax: "i-regexp" };

    await expect(validateValue(rule, "abc")).rejects.toThrow('regex rule with syntax "i-regexp" does not allow flags');
  });

  it("rejects an invalid static pattern as a document error", async () => {
    await expect(validateValue(buildPatternRule("\\d{5}"), "12345")).rejects.toThrow(
      'Invalid I-Regexp pattern "\\d{5}"'
    );
  });

  it("keeps ECMAScript behaviour when syntax is absent or ecmascript", async () => {
    expect((await validateValue(buildRegexRule("^\\d{5}"), "123456")).success).toBe(true);
    expect((await validateValue({ ...buildRegexRule("^\\d{5}"), syntax: "ecmascript" }, "123456")).success).toBe(true);
    expect((await validateValue(buildRegexRule("^abc$", "i"), "ABC")).success).toBe(true);
  });
});

describe('matches with syntax "i-regexp"', () => {
  it("builds a predicate with syntax i-regexp", () => {
    expect(matches(ref("a"), "[0-9]+", { syntax: "i-regexp" })).toStrictEqual({
      type: "matches",
      left: ref("a"),
      right: { type: "st", value: "[0-9]+" },
      flags: undefined,
      syntax: "i-regexp",
    });
  });

  it("keeps building ECMAScript predicates with flags", () => {
    expect(matches(ref("a"), "^a$", "i")).toStrictEqual({
      type: "matches",
      left: ref("a"),
      right: { type: "st", value: "^a$" },
      flags: "i",
    });
    expect(matches(ref("a"), "^a$", { flags: "i" })).toMatchObject({ flags: "i" });
  });

  it("matches the whole value", () => {
    expect(matchesFunction("12345", "[0-9]{5}", undefined, "i-regexp")).toBe(true);
    expect(matchesFunction("123456", "[0-9]{5}", undefined, "i-regexp")).toBe(false);
    expect(matchesFunction("^a", "^a", undefined, "i-regexp")).toBe(true);
    expect(matchesFunction("a", "^a", undefined, "i-regexp")).toBe(false);
  });

  it("is unresolved for an invalid pattern", () => {
    expect(matchesFunction("12345", "\\d{5}", undefined, "i-regexp")).toBeUndefined();
  });

  const schemaWithPatternFrom = (pattern: ReturnType<typeof matches>) =>
    object({
      pattern: string(),
      value: string().satisfies(pattern),
    });

  it("validates against a pattern taken from another field", async () => {
    const schema = schemaWithPatternFrom(matches(ref("value"), ref("pattern"), { syntax: "i-regexp" }));

    expect((await validate(schema, undefined, { pattern: "[0-9]+", value: "123" })).success).toBe(true);
    expect((await validate(schema, undefined, { pattern: "[0-9]+", value: "12a" })).success).toBe(false);
  });

  it("is unresolved, not an exception, for an invalid pattern from a referenced field", async () => {
    const schema = schemaWithPatternFrom(matches(ref("value"), ref("pattern"), { syntax: "i-regexp" }));

    expect(await validate(schema, undefined, { pattern: "(a)\\1", value: "aa" })).toEqual({
      success: true,
      values: { pattern: "(a)\\1", value: "aa" },
    });
  });

  it("rejects an invalid static pattern as a document error", async () => {
    const schema = schemaWithPatternFrom(matches(ref("value"), "\\d+", { syntax: "i-regexp" }));

    await expect(validate(schema, undefined, { pattern: "", value: "1" })).rejects.toThrow(
      'Invalid I-Regexp pattern "\\d+"'
    );
  });

  it("rejects flags as a document error", async () => {
    const predicate = { ...matches(ref("value"), "[a-z]+", { syntax: "i-regexp" }), flags: "i" };
    const schema = schemaWithPatternFrom(predicate);

    await expect(validate(schema, undefined, { pattern: "", value: "a" })).rejects.toThrow(
      'matches with syntax "i-regexp" does not allow flags'
    );
  });
});

describe("string builder", () => {
  it("emits syntax i-regexp from .pattern()", () => {
    expect(string().pattern("[0-9]{5}", "zip").rules).toStrictEqual([
      { type: "regex", regex: "[0-9]{5}", code: "zip", syntax: "i-regexp" },
    ]);
  });

  it("emits syntax i-regexp from .pattern() inside when()", () => {
    const schema = string().when(matches(ref("country"), "NL", { syntax: "i-regexp" }), (b) =>
      b.pattern("[1-9][0-9]{3} ?[A-Z]{2}")
    );

    expect(schema.rules[0]).toMatchObject({
      type: "conditional",
      cases: [{ then: { type: "regex", regex: "[1-9][0-9]{3} ?[A-Z]{2}", syntax: "i-regexp" } }],
    });
  });
});
