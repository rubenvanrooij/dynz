import { describe, expect, it } from "vitest";
import { matches, matchesFunction, v } from "../../functions";
import { ref } from "../../reference";
import { object, string } from "../../schemas";
import { type Context, SchemaType } from "../../types";
import { validate } from "../../validate";
import { buildPatternRule, type RegexRule, regexRule } from "./index";

const evaluate = (rule: RegexRule, value: string) =>
  regexRule({
    rule,
    value,
    path: "$.field",
    schema: { type: SchemaType.STRING },
    context: {} as unknown as Context<never>,
  });

const validateValue = (rule: RegexRule, value: string) =>
  validate({ type: SchemaType.OBJECT, fields: { field: { type: SchemaType.STRING, rules: [rule] } } }, undefined, {
    field: value,
  });

describe("builders reject invalid patterns where the schema is built", () => {
  it("throws from buildPatternRule and string().pattern()", () => {
    expect(() => buildPatternRule("\\d{5}")).toThrow('Invalid I-Regexp pattern "\\d{5}"');
    expect(() => string().pattern("^(?=a)")).toThrow("Invalid I-Regexp pattern");
    expect(() => string().when(matches(ref("x"), "NL"), (b) => b.pattern("(a)\\1"))).toThrow(
      "Invalid I-Regexp pattern"
    );
  });

  it("throws from matches() for a static pattern", () => {
    expect(() => matches(ref("a"), "\\d+")).toThrow('Invalid I-Regexp pattern "\\d+"');
    expect(() => matches(ref("a"), v("\\d+"))).toThrow('Invalid I-Regexp pattern "\\d+"');
  });

  it("does not check a pattern from another field when building", () => {
    expect(() => matches(ref("a"), ref("pattern"))).not.toThrow();
  });
});

describe("buildPatternRule", () => {
  it("builds a regex rule", () => {
    expect(buildPatternRule("[0-9]{5}")).toStrictEqual({ type: "regex", regex: "[0-9]{5}", code: undefined });
  });

  it("builds a regex rule with a custom code", () => {
    expect(buildPatternRule("[A-Z]+", "UPPERCASE_ONLY")).toEqual({
      type: "regex",
      regex: "[A-Z]+",
      code: "UPPERCASE_ONLY",
    });
  });
});

describe("regexRule", () => {
  it("matches the whole value", () => {
    const rule = buildPatternRule("[0-9]{5}");

    expect(evaluate(rule, "12345")).toBeUndefined();
    expect(evaluate(rule, "123456")).toBeDefined();
    expect(evaluate(rule, "a12345")).toBeDefined();
  });

  it("treats ^ and $ as ordinary characters", () => {
    expect(evaluate(buildPatternRule("^a"), "^a")).toBeUndefined();
    expect(evaluate(buildPatternRule("^a"), "a")).toBeDefined();
    expect(evaluate(buildPatternRule("a$"), "a")).toBeDefined();
  });

  it("does not match a newline with .", () => {
    expect(evaluate(buildPatternRule("."), "\n")).toBeDefined();
    expect(evaluate(buildPatternRule("."), "\r")).toBeDefined();
  });

  it("is case-sensitive", () => {
    const rule = buildPatternRule("[a-z]+");

    expect(evaluate(rule, "lowercase")).toBeUndefined();
    expect(evaluate(rule, "UPPERCASE")).toBeDefined();
    expect(evaluate(buildPatternRule("[Yy][Ee][Ss]"), "yEs")).toBeUndefined();
  });

  it("supports unicode categories", () => {
    expect(evaluate(buildPatternRule("\\p{Lu}\\p{Ll}*"), "Émile")).toBeUndefined();
    expect(evaluate(buildPatternRule("\\p{Lu}\\p{Ll}*"), "émile")).toBeDefined();
  });

  it("returns a regex error with the value and pattern in the message", () => {
    expect(evaluate(buildPatternRule("[A-Z]+"), "lowercase")).toEqual({
      code: "regex",
      regex: "[A-Z]+",
      message: "The value lowercase does not match the regex [A-Z]+",
    });
  });

  it("throws for a non-string value", () => {
    expect(() => evaluate(buildPatternRule("[0-9]+"), 12 as unknown as string)).toThrow(
      "regexRule expects a string value"
    );
  });
});

describe("regex rule in validate()", () => {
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

  it("rejects an invalid static pattern as a document error", async () => {
    const rule = { type: "regex", regex: "\\d{5}" } as RegexRule;

    await expect(validateValue(rule, "12345")).rejects.toThrow('Invalid I-Regexp pattern "\\d{5}"');
  });

  it("rejects an ECMAScript-only pattern as a document error", async () => {
    const rule = { type: "regex", regex: "^(?=.*[a-z]).+$" } as RegexRule;

    await expect(validateValue(rule, "abc")).rejects.toThrow("Invalid I-Regexp pattern");
  });
});

describe("matches", () => {
  it("builds a predicate", () => {
    expect(matches(ref("a"), "[0-9]+")).toStrictEqual({
      type: "matches",
      left: ref("a"),
      right: { type: "st", value: "[0-9]+" },
    });
  });

  it("matches the whole value", () => {
    expect(matchesFunction("12345", "[0-9]{5}")).toBe(true);
    expect(matchesFunction("123456", "[0-9]{5}")).toBe(false);
    expect(matchesFunction("^a", "^a")).toBe(true);
    expect(matchesFunction("a", "^a")).toBe(false);
  });

  it("is unresolved for a missing value or an invalid pattern", () => {
    expect(matchesFunction(undefined, "[0-9]+")).toBeUndefined();
    expect(matchesFunction("1", undefined)).toBeUndefined();
    expect(matchesFunction("12345", "\\d{5}")).toBeUndefined();
  });

  const schemaWithPredicate = (predicate: ReturnType<typeof matches>) =>
    object({
      pattern: string(),
      value: string().satisfies(predicate),
    });

  it("validates against a pattern taken from another field", async () => {
    const schema = schemaWithPredicate(matches(ref("value"), ref("pattern")));

    expect((await validate(schema, undefined, { pattern: "[0-9]+", value: "123" })).success).toBe(true);
    expect((await validate(schema, undefined, { pattern: "[0-9]+", value: "12a" })).success).toBe(false);
  });

  it("is unresolved, not an exception, for an invalid pattern from a referenced field", async () => {
    const schema = schemaWithPredicate(matches(ref("value"), ref("pattern")));

    expect(await validate(schema, undefined, { pattern: "(a)\\1", value: "aa" })).toEqual({
      success: true,
      values: { pattern: "(a)\\1", value: "aa" },
    });
  });

  it("is unresolved, not an exception, for an invalid static pattern", async () => {
    // As in a hand-written document: the matches() builder would reject this pattern.
    const predicate = { type: "matches", left: ref("value"), right: v("\\d+") } as ReturnType<typeof matches>;
    const schema = schemaWithPredicate(predicate);

    expect((await validate(schema, undefined, { pattern: "", value: "1" })).success).toBe(true);
  });
});

describe("string builder", () => {
  it("emits a regex rule from .pattern()", () => {
    expect(string().pattern("[0-9]{5}", "zip").rules).toStrictEqual([
      { type: "regex", regex: "[0-9]{5}", code: "zip" },
    ]);
  });

  it("emits a regex rule from .pattern() inside when()", () => {
    const schema = string().when(matches(ref("country"), "NL"), (b) => b.pattern("[1-9][0-9]{3} ?[A-Z]{2}"));

    expect(schema.rules[0]).toMatchObject({
      type: "conditional",
      cases: [{ then: { type: "regex", regex: "[1-9][0-9]{3} ?[A-Z]{2}" } }],
    });
  });
});
