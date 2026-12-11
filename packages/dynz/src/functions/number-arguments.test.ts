import { describe, expect, it } from "vitest";
import { ref } from "../reference";
import { array, number, object, string } from "../schemas";
import type { ValueType } from "../types";
import { validate } from "../validate";
import { atanFunction } from "./atan-function";
import { ceil, ceilFunction } from "./ceil-function";
import { cosFunction } from "./cos-function";
import { divideFunction } from "./divide-function";
import { eq } from "./equals-function";
import { floorFunction } from "./floor-function";
import { maxFunction } from "./max-function";
import { minFunction } from "./min-function";
import { multiplyFunction } from "./multiply-function";
import { sinFunction } from "./sin-function";
import { sizeFunction } from "./size-function";
import { subFunction } from "./sub-function";
import { sum, sumFunction } from "./sum-function";
import { tanFunction } from "./tan-function";

// Values a reference can resolve to that are not numbers. Before, `Number()` turned each into one.
const NOT_NUMBERS: [string, unknown][] = [
  ["an array", [1.5]],
  ["an empty array", []],
  ["a boolean", true],
  ["an empty string", ""],
  ["a whitespace-only string", "  "],
  ["a hex string", "0x10"],
  ["a non-numeric string", "abc"],
  ["an object", { value: 1 }],
];

const asValue = (value: unknown) => value as ValueType;

describe("math functions with an argument that is not a number", () => {
  const single: [string, (value: ValueType | undefined) => number | undefined][] = [
    ["ceil", ceilFunction],
    ["floor", floorFunction],
    ["sin", sinFunction],
    ["cos", cosFunction],
    ["tan", tanFunction],
    ["atan", atanFunction],
  ];

  describe.each(single)("%s", (_, fn) => {
    it.each(NOT_NUMBERS)("has no value for %s", (_, value) => {
      expect(fn(asValue(value))).toBeUndefined();
    });

    it("reads a number string in JSON number syntax", () => {
      expect(fn(" 1.5 ")).toBe(fn(1.5));
    });
  });

  const many: [string, (value: Array<ValueType | undefined>) => number | undefined][] = [
    ["sum", sumFunction],
    ["sub", subFunction],
    ["multiply", multiplyFunction],
    ["divide", divideFunction],
  ];

  describe.each(many)("%s", (_, fn) => {
    it.each(NOT_NUMBERS)("has no value when one argument is %s", (_, value) => {
      expect(fn([4, asValue(value)])).toBeUndefined();
      expect(fn([asValue(value), 4])).toBeUndefined();
    });

    it("has no value when an argument is missing", () => {
      expect(fn([4, undefined])).toBeUndefined();
    });

    it("reads number strings in JSON number syntax", () => {
      expect(fn(["8", " 2 "])).toBe(fn([8, 2]));
    });
  });

  it("computes sub and divide left to right", () => {
    expect(subFunction([10, 3, 2])).toBe(5);
    expect(divideFunction([12, 3, 2])).toBe(2);
  });

  describe.each([
    ["min", minFunction],
    ["max", maxFunction],
  ] as const)("%s", (_, fn) => {
    it.each(NOT_NUMBERS)("skips %s, like a missing argument", (_, value) => {
      expect(fn([asValue(value), 5])).toBe(5);
    });

    it("gives 0 when no argument is a number", () => {
      expect(fn([true, [1.5]])).toBe(0);
    });
  });

  describe("size", () => {
    it.each([
      ["a boolean", true],
      ["an object", { value: 1 }],
      ["nothing", undefined],
      ["null", null],
    ])("has no value for %s", (_, value) => {
      expect(sizeFunction(asValue(value))).toBeUndefined();
    });

    it("still gives the length of a string or an array, and a number itself", () => {
      expect(sizeFunction("0x10")).toBe(4);
      expect(sizeFunction(asValue([1.5]))).toBe(1);
      expect(sizeFunction(7)).toBe(7);
    });
  });

  it("matches the examples from the issue", () => {
    expect(ceilFunction(asValue([1.5]))).toBeUndefined();
    expect(floorFunction(asValue([1.5]))).toBeUndefined();
    expect(sumFunction([true, 1])).toBeUndefined();
    expect(ceilFunction("")).toBeUndefined();
    expect(ceilFunction("0x10")).toBeUndefined();
    expect(ceilFunction("1.5")).toBe(2);
    expect(ceilFunction(" 1.5 ")).toBe(2);
  });
});

describe("rules and predicates over a function with a non-number argument", () => {
  const schema = object({
    list: array(number()),
    n: number().equals(ceil(ref("list"))),
  });

  it("treats the result like a missing reference, so the rule passes", async () => {
    expect((await validate(schema, undefined, { list: [1.5], n: 2 })).success).toBe(true);
    expect((await validate(schema, undefined, { list: [1.5], n: 3 })).success).toBe(true);
  });

  it("still compares against a number argument", async () => {
    const withNumber = object({ x: number(), n: number().equals(ceil(ref("x"))) });

    expect((await validate(withNumber, undefined, { x: 1.5, n: 2 })).success).toBe(true);
    expect((await validate(withNumber, undefined, { x: 1.5, n: 3 })).success).toBe(false);
  });

  it("gives false in eq, so a condition built on it does not apply", async () => {
    const conditional = object({
      flag: string(),
      note: string().setRequired(eq(sum(ref("flag"), 1), 2)),
    });

    expect((await validate(conditional, undefined, { flag: "1" })).success).toBe(false);
    expect((await validate(conditional, undefined, { flag: "true" })).success).toBe(true);
  });

  it("gives true in eq when both sides have no value, as for two missing references", async () => {
    const both = object({
      a: string(),
      b: string(),
      note: string().setRequired(eq(sum(ref("a")), sum(ref("b")))),
    });

    expect((await validate(both, undefined, { a: "true", b: "x" })).success).toBe(false);
    expect((await validate(both, undefined, { a: "1", b: "x" })).success).toBe(true);
  });
});
