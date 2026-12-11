import { describe, expect, it } from "vitest";
import { v } from "../../functions";
import { REFERENCE_TYPE, ref } from "../../reference";
import { array, date, number, type StringSchema, string } from "../../schemas";
import type { Context, Schema } from "../../types";
import { buildNotIncludesRule, notIncludesRule } from "./index";

describe("notIncludes rule builder", () => {
  it("should create notIncludes rule with string value", () => {
    const rule = buildNotIncludesRule(v("foo"));

    expect(rule).toEqual({ type: "not_includes", notIncludes: v("foo") });
  });

  it("should create notIncludes rule with reference", () => {
    const rule = buildNotIncludesRule(ref("$.substring"));

    expect(rule).toEqual({ type: "not_includes", notIncludes: { type: REFERENCE_TYPE, path: "$.substring" } });
  });

  it("should create notIncludes rule with custom code", () => {
    const rule = buildNotIncludesRule(v("foo"), "MUST_NOT_INCLUDE_FOO");

    expect(rule).toEqual({ type: "not_includes", notIncludes: v("foo"), code: "MUST_NOT_INCLUDE_FOO" });
  });
});

describe("notIncludesRule validator - string", () => {
  const mockContext = {} as unknown as Context<StringSchema>;
  const mockSchema = string();

  it("should return undefined when string does not contain the value", () => {
    const rule = buildNotIncludesRule(v("baz"));

    expect(
      notIncludesRule({ rule, value: "foobar", path: "test", schema: mockSchema, context: mockContext })
    ).toBeUndefined();
  });

  it("should return error when string contains the value", async () => {
    const rule = buildNotIncludesRule(v("foo"));

    const result = await notIncludesRule({
      rule,
      value: "foobar",
      path: "test",
      schema: mockSchema,
      context: mockContext,
    });

    expect(result).toBeDefined();
    expect(result?.code).toBe("not_includes");
    expect(result?.message).toContain("foobar");
    expect(result?.message).toContain("foo");
    expect(result?.notIncludes).toBe("foo");
  });

  it("should return undefined when resolved value is undefined", () => {
    const rule = buildNotIncludesRule(undefined);

    expect(
      notIncludesRule({ rule, value: "foobar", path: "test", schema: mockSchema, context: mockContext })
    ).toBeUndefined();
  });
});

describe("notIncludesRule validator - array", () => {
  const mockContext = {} as unknown as Context<Schema>;
  const mockSchema = array(string());

  it("should return undefined when array does not contain the value", () => {
    const rule = buildNotIncludesRule(v("grape"));

    expect(
      notIncludesRule({ rule, value: ["apple", "banana"], path: "test", schema: mockSchema, context: mockContext })
    ).toBeUndefined();
  });

  it("should return error when array contains the value", async () => {
    const rule = buildNotIncludesRule(v("banana"));

    const result = await notIncludesRule({
      rule,
      value: ["apple", "banana", "cherry"],
      path: "test",
      schema: mockSchema,
      context: mockContext,
    });

    expect(result).toBeDefined();
    expect(result?.code).toBe("not_includes");
    expect(result?.notIncludes).toBe("banana");
  });

  it("should return undefined when array is empty", () => {
    const rule = buildNotIncludesRule(v("foo"));

    expect(
      notIncludesRule({ rule, value: [], path: "test", schema: mockSchema, context: mockContext })
    ).toBeUndefined();
  });
});

describe("notIncludesRule validator - array of dates", () => {
  const mockContext = {} as unknown as Context<Schema>;
  const rule = buildNotIncludesRule(v(new Date("2024-06-15T00:00:00Z")));

  it.each([
    ["Dates", [new Date("2024-06-14T00:00:00Z"), new Date("2024-06-15T00:00:00Z")]],
    ["RFC 3339 strings", ["2024-06-14T00:00:00Z", "2024-06-15T02:00:00+02:00"]],
  ])("should return error when the array contains the same instant as %s", (_, value) => {
    expect(notIncludesRule({ rule, value, path: "test", schema: array(date()), context: mockContext })).toEqual(
      expect.objectContaining({ code: "not_includes" })
    );
  });

  it("should return undefined when no item is the same instant", () => {
    const value = [new Date("2024-06-14T00:00:00Z"), "2024-06-16T00:00:00Z"];

    expect(notIncludesRule({ rule, value, path: "test", schema: array(date()), context: mockContext })).toBeUndefined();
  });

  it("should compare non-date items by identity", () => {
    const numbers = buildNotIncludesRule(v(1));

    expect(
      notIncludesRule({ rule: numbers, value: ["1"], path: "test", schema: array(number()), context: mockContext })
    ).toBeUndefined();
  });
});
