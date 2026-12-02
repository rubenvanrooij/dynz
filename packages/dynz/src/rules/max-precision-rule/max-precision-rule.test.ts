import { describe, expect, it } from "vitest";
import { v } from "../../functions";
import { REFERENCE_TYPE, ref } from "../../reference";
import { type NumberSchema, number } from "../../schemas";
import type { Context } from "../../types";
import { buildMaxPrecisionRule, maxPrecisionRule } from "./index";

describe("maxPrecision rule", () => {
  it("should create maxPrecision rule with number value", () => {
    const rule = buildMaxPrecisionRule(v(2));

    expect(rule).toEqual({
      type: "max_precision",
      maxPrecision: v(2),
    });
  });

  it("should create maxPrecision rule with reference", () => {
    const reference = ref("$.maxPrecision");
    const rule = buildMaxPrecisionRule(reference);

    expect(rule).toEqual({
      type: "max_precision",
      maxPrecision: { type: REFERENCE_TYPE, path: "$.maxPrecision" },
    });
  });

  it("should create maxPrecision rule with custom code", () => {
    const rule = buildMaxPrecisionRule(v(3), "PRECISION_TOO_HIGH");

    expect(rule).toEqual({
      type: "max_precision",
      maxPrecision: v(3),
      code: "PRECISION_TOO_HIGH",
    });
  });
});

describe("maxPrecisionRule validator", () => {
  const mockContext = {} as unknown as Context<NumberSchema>;
  const mockSchema = number();

  it("should return undefined when precision is within maximum", () => {
    const rule = buildMaxPrecisionRule(v(2));

    const result = maxPrecisionRule({
      rule,
      value: 1.23,
      path: "testPath",
      schema: mockSchema,
      context: mockContext,
    });

    expect(result).toBeUndefined();
  });

  it("should return error when precision exceeds maximum", async () => {
    const rule = buildMaxPrecisionRule(v(2));

    const result = await maxPrecisionRule({
      rule,
      value: 1.23456,
      path: "testPath",
      schema: mockSchema,
      context: mockContext,
    });

    expect(result).toBeDefined();
    expect(result?.code).toBe("max_precision");
    expect(result?.message).toContain("testPath");
    expect(result?.message).toContain("precision");
  });

  it("should return undefined when resolved maxPrecision is undefined", () => {
    const rule = buildMaxPrecisionRule(undefined);

    const result = maxPrecisionRule({
      rule,
      value: 1.23456,
      path: "testPath",
      schema: mockSchema,
      context: mockContext,
    });

    expect(result).toBeUndefined();
  });

  it("should handle larger threshold correctly", () => {
    const rule = buildMaxPrecisionRule(v(4));

    const result = maxPrecisionRule({
      rule,
      value: 1.3243,
      path: "piValue",
      schema: mockSchema,
      context: mockContext,
    });

    expect(result).toBeUndefined();
  });

  it("should include correct error message format", async () => {
    const rule = buildMaxPrecisionRule(v(1));

    const result = await maxPrecisionRule({
      rule,
      value: 1.32432,
      path: "$.price",
      schema: mockSchema,
      context: mockContext,
    });

    expect(result?.message).toContain("$.price");
    expect(result?.message).toContain("precision of 5");
    expect(result?.message).toContain("maximum precision of 1");
    expect(result?.code).toBe("max_precision");
  });

  it("should handle whole numbers correctly", () => {
    const rule = buildMaxPrecisionRule(v(2));

    const result = maxPrecisionRule({
      rule,
      value: 42,
      path: "testPath",
      schema: mockSchema,
      context: mockContext,
    });

    expect(result).toBeUndefined();
  });

  it("should return undefined when precision equals maximum", () => {
    const rule = buildMaxPrecisionRule(v(3));

    const result = maxPrecisionRule({
      rule,
      value: 1.234,
      path: "testPath",
      schema: mockSchema,
      context: mockContext,
    });

    expect(result).toBeUndefined();
  });
});

describe("maxPrecisionRule precision count", () => {
  const mockContext = {} as unknown as Context<NumberSchema>;
  const mockSchema = number();

  const validate = async (value: number, maxPrecision: number) =>
    await maxPrecisionRule({
      rule: buildMaxPrecisionRule(v(maxPrecision)),
      value,
      path: "$.value",
      schema: mockSchema,
      context: mockContext,
    });

  it.each([
    // value, printed as, actual decimals, passes max_precision(2)
    [0.0000001, "1e-7", 7, false],
    [0.00000000015, "1.5e-10", 11, false],
    [1500000000000000000000, "1.5e+21", 0, true],
    [0.0000015, "0.0000015", 7, false],
    [1.25, "1.25", 2, true],
  ] as const)("counts %s (printed as %s) as %i decimals", async (value, printed, decimals, passes) => {
    expect(value.toString()).toBe(printed);

    const result = await validate(value, 2);

    if (passes) {
      expect(result).toBeUndefined();
    } else {
      expect(result?.code).toBe("max_precision");
      expect(result?.message).toContain(`has a precision of ${decimals},`);
    }
  });

  it.each([
    [0.0000001, 7],
    [0.00000000015, 11],
    [1500000000000000000000, 0],
    [0.0000015, 7],
    [1.25, 2],
    [-1.5e-10, 11],
    [-1.5e21, 0],
    [1.2345e-7, 11],
    [1e21, 0],
    [123.456, 3],
    [-0.5, 1],
    [0, 0],
  ])("passes %s at exactly its precision (%i) and fails one below", async (value, decimals) => {
    expect(await validate(value, decimals)).toBeUndefined();
    if (decimals > 0) {
      expect((await validate(value, decimals - 1))?.message).toContain(`has a precision of ${decimals},`);
    }
  });

  it("keeps counting float artefacts: 0.1 + 0.2 has 17 decimals", async () => {
    const value = 0.1 + 0.2;
    expect(value.toString()).toBe("0.30000000000000004");

    expect(await validate(value, 17)).toBeUndefined();
    expect((await validate(value, 16))?.message).toContain("has a precision of 17,");
  });

  it("reports the corrected precision in the error message", async () => {
    const result = await validate(0.0000001, 2);

    expect(result).toEqual({
      code: "max_precision",
      maxPrecision: 2,
      message:
        "The value 1e-7 for schema $.value has a precision of 7, which is greater than the maximum precision of 2",
    });
  });
});
