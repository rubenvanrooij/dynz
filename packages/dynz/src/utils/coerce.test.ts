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

    it.each([
      ["2024-02-29", "2024-02-29T00:00:00.000Z"],
      ["2000-02-29", "2000-02-29T00:00:00.000Z"],
      ["2023-12-31T23:59:59Z", "2023-12-31T23:59:59.000Z"],
      ["2023-12-31t23:59:59.123z", "2023-12-31T23:59:59.123Z"],
      ["2023-06-15 10:30:00+02:00", "2023-06-15T08:30:00.000Z"],
      ["2023-06-15T10:30-05:30", "2023-06-15T16:00:00.000Z"],
    ])("should coerce valid date string %s", (value, expected) => {
      const result = coerceSchema({ type: SchemaType.DATE, coerce: true }, value);

      expect(result).toEqual(new Date(expected));
    });

    it("should read a date-time without offset as local time", () => {
      const result = coerceSchema({ type: SchemaType.DATE, coerce: true }, "2024-06-15T10:00:00");

      expect(result).toEqual(new Date(2024, 5, 15, 10, 0, 0));
    });

    it.each([
      "2023-02-29",
      "2023-02-31",
      "1900-02-29",
      "2023-04-31",
      "2023-13-01",
      "2023-00-10",
      "2023-01-00",
      "2023-01-01T24:00:00Z",
      "2023-01-01T25:00",
      "2023-01-01T10:60:00Z",
      "2023-01-01T10:00:60Z",
      "2023-01-01T10:00:00+24:00",
      "2023-01-01T10:00:00+02:60",
      "2023-1-1",
      "2023/01/01",
      "Jan 1 2023",
      "nope",
      "",
    ])("should leave impossible or malformed date string %j as a string", (value) => {
      const result = coerceSchema({ type: SchemaType.DATE, coerce: true }, value);

      expect(result).toBe(value);
    });

    it("should return original value if not string or number", () => {
      const schema = { type: SchemaType.DATE, coerce: true };
      const value = { custom: "object" };

      const result = coerceSchema(schema, value);

      expect(result).toBe(value);
    });
  });

  describe("NUMBER schema coercion", () => {
    it("should coerce string to number", () => {
      const schema = { type: SchemaType.NUMBER, coerce: true };
      const value = "123.45";

      const result = coerceSchema(schema, value);

      expect(result).toBe(123.45);
    });

    it("should coerce boolean to number", () => {
      const schema = { type: SchemaType.NUMBER, coerce: true };
      const trueValue = true;
      const falseValue = false;

      const trueResult = coerceSchema(schema, trueValue);
      const falseResult = coerceSchema(schema, falseValue);

      expect(trueResult).toBe(1);
      expect(falseResult).toBe(0);
    });

    it("should return original number value", () => {
      const schema = { type: SchemaType.NUMBER, coerce: true };
      const value = 42;

      const result = coerceSchema(schema, value);

      expect(result).toBe(42);
    });

    it("should coerce invalid string to NaN", () => {
      const schema = { type: SchemaType.NUMBER, coerce: true };
      const value = "invalid";

      const result = coerceSchema(schema, value);

      expect(result).toBeNaN();
    });
  });

  describe("BOOLEAN schema coercion", () => {
    it("should return original boolean value", () => {
      const schema = { type: SchemaType.BOOLEAN, coerce: true };

      const trueResult = coerceSchema(schema, true);
      const falseResult = coerceSchema(schema, false);

      expect(trueResult).toBe(true);
      expect(falseResult).toBe(false);
    });

    it("should coerce 'true' string to true", () => {
      const schema = { type: SchemaType.BOOLEAN, coerce: true };
      const value = "true";

      const result = coerceSchema(schema, value);

      expect(result).toBe(true);
    });

    it("should coerce 'false' string to false", () => {
      const schema = { type: SchemaType.BOOLEAN, coerce: true };
      const value = "false";

      const result = coerceSchema(schema, value);

      expect(result).toBe(false);
    });

    it("should coerce truthy values to true", () => {
      const schema = { type: SchemaType.BOOLEAN, coerce: true };

      expect(coerceSchema(schema, 1)).toBe(true);
      expect(coerceSchema(schema, "hello")).toBe(true);
      expect(coerceSchema(schema, {})).toBe(true);
      expect(coerceSchema(schema, [])).toBe(true);
    });

    it("should coerce falsy values to false", () => {
      const schema = { type: SchemaType.BOOLEAN, coerce: true };

      expect(coerceSchema(schema, 0)).toBe(false);
      expect(coerceSchema(schema, "")).toBe(false);
    });
  });

  describe("STRING schema coercion", () => {
    it("should coerce number to string", () => {
      const schema = { type: SchemaType.STRING, coerce: true };
      const value = 123;

      const result = coerceSchema(schema, value);

      expect(result).toBe("123");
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

    it("should coerce iterable to array", () => {
      const schema = {
        type: SchemaType.ARRAY,
        coerce: true,
        schema: { type: SchemaType.NUMBER },
      };
      const value = new Set([1, 2, 3]);

      const result = coerceSchema(schema, value);

      expect(result).toEqual([1, 2, 3]);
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
