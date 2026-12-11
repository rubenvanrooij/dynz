import { describe, expect, it } from "vitest";
import { SchemaType } from "../types";
import { coerceSchema } from "./coerce";

describe("coerce", () => {
  describe("when coerce is false or not set", () => {
    it("should return original value for string schema without coerce", () => {
      const schema = { type: SchemaType.STRING };
      const value = 123;
      const result = coerceSchema(schema, value);

      expect(result).toBe(123);
    });

    it("should return original value when coerce is false", () => {
      const schema = { type: SchemaType.STRING, coerce: false };
      const value = 123;

      const result = coerceSchema(schema, value);

      expect(result).toBe(123);
    });
  });

  describe("when value is null or undefined", () => {
    it("should return null when value is null", () => {
      const schema = { type: SchemaType.STRING, coerce: true };

      const result = coerceSchema(schema, null);

      expect(result).toBe(null);
    });

    it("should return undefined when value is undefined", () => {
      const schema = { type: SchemaType.STRING, coerce: true };

      const result = coerceSchema(schema, undefined);

      expect(result).toBe(undefined);
    });
  });

  describe("DATE schema coercion", () => {
    it("should coerce string to Date", () => {
      const schema = { type: SchemaType.DATE, coerce: true };
      const value = "2024-01-01";

      const result = coerceSchema(schema, value);

      expect(result).toEqual(new Date("2024-01-01"));
    });

    it("should coerce number to Date", () => {
      const schema = { type: SchemaType.DATE, coerce: true };
      const value = 1640995200000; // 2022-01-01 00:00:00 UTC

      const result = coerceSchema(schema, value);

      expect(result).toEqual(new Date(1640995200000));
    });

    it("should return original value if not string or number", () => {
      const schema = { type: SchemaType.DATE, coerce: true };
      const value = { custom: "object" };

      const result = coerceSchema(schema, value);

      expect(result).toBe(value);
    });
  });

  describe("NUMBER schema coercion", () => {
    const schema = { type: SchemaType.NUMBER, coerce: true };

    it.each([
      ["12", 12],
      ["123.45", 123.45],
      [" -1.5 ", -1.5],
      ["\t1e3\n", 1000],
      ["0", 0],
      ["-0.5", -0.5],
      ["2E-2", 0.02],
      ["1.5e+3", 1500],
    ])("converts a JSON number string %j to %s", (value, expected) => {
      expect(coerceSchema(schema, value)).toBe(expected);
    });

    it.each(["", " ", "\t\n\r "])("converts the empty or whitespace-only string %j to no value", (value) => {
      expect(coerceSchema(schema, value)).toBeUndefined();
    });

    it.each(["0x10", "0b11", "0o17", "+1", "01", ".5", "5.", "1,5", "Infinity", "NaN", "invalid", "12abc", "\u00a012"])(
      "leaves the non-JSON-number string %j unchanged",
      (value) => {
        expect(coerceSchema(schema, value)).toBe(value);
      }
    );

    it.each([[true], [false], [[]], [[5]], [{}]])("leaves the non-string %j unchanged", (value) => {
      expect(coerceSchema(schema, value)).toBe(value);
    });

    it("should return original number value", () => {
      expect(coerceSchema(schema, 42)).toBe(42);
    });
  });

  describe("BOOLEAN schema coercion", () => {
    const schema = { type: SchemaType.BOOLEAN, coerce: true };

    it("should return original boolean value", () => {
      expect(coerceSchema(schema, true)).toBe(true);
      expect(coerceSchema(schema, false)).toBe(false);
    });

    it("converts exactly 'true' and 'false'", () => {
      expect(coerceSchema(schema, "true")).toBe(true);
      expect(coerceSchema(schema, "false")).toBe(false);
    });

    it("converts the empty string to no value", () => {
      expect(coerceSchema(schema, "")).toBeUndefined();
    });

    it.each(["0", "1", "no", "yes", "FALSE", "True", " true", "hello", " "])(
      "leaves the string %j unchanged",
      (value) => {
        expect(coerceSchema(schema, value)).toBe(value);
      }
    );

    it.each([[0], [1], [{}], [[]]])("leaves the non-string %j unchanged", (value) => {
      expect(coerceSchema(schema, value)).toBe(value);
    });
  });

  describe("STRING schema coercion", () => {
    it("should coerce number to string", () => {
      const schema = { type: SchemaType.STRING, coerce: true };
      const value = 123;

      const result = coerceSchema(schema, value);

      expect(result).toBe("123");
    });

    it.each([
      [0.1 + 0.2, "0.30000000000000004"],
      [1.5, "1.5"],
      [-0, "0"],
      [1e21, "1e+21"],
      [1e-7, "1e-7"],
    ])("converts the number %s to its shortest round-trip form %j", (value, expected) => {
      const schema = { type: SchemaType.STRING, coerce: true };

      expect(coerceSchema(schema, value)).toBe(expected);
    });

    it("should coerce boolean to string", () => {
      const schema = { type: SchemaType.STRING, coerce: true };

      const trueResult = coerceSchema(schema, true);
      const falseResult = coerceSchema(schema, false);

      expect(trueResult).toBe("true");
      expect(falseResult).toBe("false");
    });

    it("should return original string value", () => {
      const schema = { type: SchemaType.STRING, coerce: true };
      const value = "hello";

      const result = coerceSchema(schema, value);

      expect(result).toBe("hello");
    });

    it("should return original value if not number or boolean", () => {
      const schema = { type: SchemaType.STRING, coerce: true };
      const value = { custom: "object" };

      const result = coerceSchema(schema, value);

      expect(result).toBe(value);
    });
  });

  describe("ARRAY schema coercion", () => {
    it("should coerce string to array", () => {
      const schema = {
        type: SchemaType.ARRAY,
        coerce: true,
        schema: { type: SchemaType.STRING },
      };
      const value = "hello";

      const result = coerceSchema(schema, value);

      expect(result).toEqual(["h", "e", "l", "l", "o"]);
    });

    it("splits a string into Unicode code points", () => {
      const schema = {
        type: SchemaType.ARRAY,
        coerce: true,
        schema: { type: SchemaType.STRING },
      };

      expect(coerceSchema(schema, "a😀é")).toEqual(["a", "😀", "é"]);
    });

    it("leaves a non-string iterable unchanged", () => {
      const schema = {
        type: SchemaType.ARRAY,
        coerce: true,
        schema: { type: SchemaType.NUMBER },
      };
      const value = new Set([1, 2, 3]);

      expect(coerceSchema(schema, value)).toBe(value);
    });

    it("should return original value if not iterable", () => {
      const schema = {
        type: SchemaType.ARRAY,
        coerce: true,
        schema: { type: SchemaType.STRING },
      };
      const value = 123;

      const result = coerceSchema(schema, value);

      expect(result).toBe(value);
    });
  });

  describe("unknown schema type", () => {
    it("should return original value for unknown schema type", () => {
      // biome-ignore lint/suspicious/noExplicitAny: unit test
      const schema = { type: "unknown" as any, coerce: true };
      const value = "test";

      const result = coerceSchema(schema, value);

      expect(result).toBe(value);
    });
  });
});

describe("coerceSchema on strings: trim and blankAsAbsent", () => {
  it("trims when trim is true", () => {
    expect(coerceSchema({ type: SchemaType.STRING, trim: true }, "  a  ")).toBe("a");
  });

  it("leaves surrounding whitespace when trim is not set", () => {
    expect(coerceSchema({ type: SchemaType.STRING }, "  a  ")).toBe("  a  ");
  });

  it("trims a coerced number", () => {
    expect(coerceSchema({ type: SchemaType.STRING, coerce: true, trim: true }, 12)).toBe("12");
  });

  it.each([[""], ["   "], ["\t\n"]])("turns blank %j into no value when blankAsAbsent is true", (value) => {
    expect(coerceSchema({ type: SchemaType.STRING, blankAsAbsent: true }, value)).toBeUndefined();
  });

  it("keeps a blank string when blankAsAbsent is not set", () => {
    expect(coerceSchema({ type: SchemaType.STRING }, "  ")).toBe("  ");
  });

  it("applies the blankAsAbsent option to fields that don't set it", () => {
    expect(coerceSchema({ type: SchemaType.STRING }, " ", { blankAsAbsent: true })).toBeUndefined();
  });

  it("lets the field's blankAsAbsent: false override the option", () => {
    expect(coerceSchema({ type: SchemaType.STRING, blankAsAbsent: false }, " ", { blankAsAbsent: true })).toBe(" ");
  });

  it("does not apply the blankAsAbsent option to other schema types", () => {
    expect(coerceSchema({ type: SchemaType.ENUM, enum: { A: "a" } }, "", { blankAsAbsent: true })).toBe("");
  });

  it("leaves non-string values alone", () => {
    expect(coerceSchema({ type: SchemaType.STRING, trim: true, blankAsAbsent: true }, 12)).toBe(12);
  });
});
