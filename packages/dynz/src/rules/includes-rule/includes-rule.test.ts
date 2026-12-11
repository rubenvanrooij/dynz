import { describe, expect, it } from "vitest";
import { v } from "../../functions";
import { REFERENCE_TYPE, ref } from "../../reference";
import { array, date, number, type StringSchema, string } from "../../schemas";
import type { Context, Schema } from "../../types";
import { buildIncludesRule, includesRule } from "./index";

describe("includes rule builder", () => {
  it("should create includes rule with string value", () => {
    const rule = buildIncludesRule(v("foo"));

    expect(rule).toEqual({ type: "includes", includes: v("foo") });
  });

  it("should create includes rule with reference", () => {
    const rule = buildIncludesRule(ref("$.substring"));

    expect(rule).toEqual({ type: "includes", includes: { type: REFERENCE_TYPE, path: "$.substring" } });
  });

  it("should create includes rule with custom code", () => {
    const rule = buildIncludesRule(v("foo"), "MUST_INCLUDE_FOO");

    expect(rule).toEqual({ type: "includes", includes: v("foo"), code: "MUST_INCLUDE_FOO" });
  });
});

describe("includesRule validator - string", () => {
  const mockContext = {} as unknown as Context<StringSchema>;
  const mockSchema = string();

  it("should return undefined when string contains the value", () => {
    const rule = buildIncludesRule(v("foo"));

    expect(
      includesRule({ rule, value: "foobar", path: "test", schema: mockSchema, context: mockContext })
    ).toBeUndefined();
  });

  it("should return error when string does not contain the value", async () => {
    const rule = buildIncludesRule(v("baz"));

    const result = await includesRule({
      rule,
      value: "foobar",
      path: "test",
      schema: mockSchema,
      context: mockContext,
    });

    expect(result).toBeDefined();
    expect(result?.code).toBe("includes");
    expect(result?.message).toContain("foobar");
    expect(result?.message).toContain("baz");
    expect(result?.includes).toBe("baz");
  });

  it("should return undefined when resolved value is undefined", () => {
    const rule = buildIncludesRule(undefined);

    expect(
      includesRule({ rule, value: "foobar", path: "test", schema: mockSchema, context: mockContext })
    ).toBeUndefined();
  });
});

describe("includesRule validator - array", () => {
  const mockContext = {} as unknown as Context<Schema>;
  const mockSchema = array(string());

  it("should return undefined when array contains the value", () => {
    const rule = buildIncludesRule(v("banana"));

    expect(
      includesRule({
        rule,
        value: ["apple", "banana", "cherry"],
        path: "test",
        schema: mockSchema,
        context: mockContext,
      })
    ).toBeUndefined();
  });

  it("should return error when array does not contain the value", async () => {
    const rule = buildIncludesRule(v("grape"));

    const result = await includesRule({
      rule,
      value: ["apple", "banana"],
      path: "test",
      schema: mockSchema,
      context: mockContext,
    });

    expect(result).toBeDefined();
    expect(result?.code).toBe("includes");
    expect(result?.includes).toBe("grape");
  });

  it("should return error when array is empty", async () => {
    const rule = buildIncludesRule(v("foo"));

    const result = await includesRule({ rule, value: [], path: "test", schema: mockSchema, context: mockContext });

    expect(result).toBeDefined();
    expect(result?.code).toBe("includes");
  });
});

describe("includesRule validator - array of dates", () => {
  const mockContext = {} as unknown as Context<Schema>;
  const rule = buildIncludesRule(v(new Date("2024-06-15T00:00:00Z")));

  it.each([
    ["Dates", [new Date("2024-06-14T00:00:00Z"), new Date("2024-06-15T00:00:00Z")]],
    ["RFC 3339 strings", ["2024-06-14T00:00:00Z", "2024-06-15T02:00:00+02:00"]],
  ])("should return undefined when the array contains the same instant as %s", (_, value) => {
    expect(includesRule({ rule, value, path: "test", schema: array(date()), context: mockContext })).toBeUndefined();
  });

  it("should return error when no item is the same instant", () => {
    const value = [new Date("2024-06-14T00:00:00Z"), "2024-06-16T00:00:00Z"];

    expect(includesRule({ rule, value, path: "test", schema: array(date()), context: mockContext })).toEqual(
      expect.objectContaining({ code: "includes" })
    );
  });

  it("should compare non-date items by identity", () => {
    const numbers = buildIncludesRule(v(1));

    expect(
      includesRule({ rule: numbers, value: ["1"], path: "test", schema: array(number()), context: mockContext })
    ).toEqual(expect.objectContaining({ code: "includes" }));
  });
});
