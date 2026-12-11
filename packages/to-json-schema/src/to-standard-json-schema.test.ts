import { array, discriminatedUnion, eq, literal, number, object, ref, string, v } from "dynz";
import { describe, expect, it, vi } from "vitest";
import { toStandardJsonSchema } from "./to-standard-json-schema";

describe("toStandardJsonSchema", () => {
  it("produces strict-mode output with strict: true: additionalProperties:false and every property required, non-mandatory ones widened to accept null", () => {
    const schema = object({
      email: string().email(),
      age: number().min(0).max(150).optional(),
      role: string().oneOf([v("admin"), v("member")]),
      promoCode: string().setRequired(eq(ref("role"), v("admin"))),
      tags: array(string()).min(0),
    });

    expect(toStandardJsonSchema(schema, { strict: true })).toEqual({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      additionalProperties: false,
      properties: {
        email: { type: "string", format: "email" },
        // "age" is optional, "promoCode" is only conditionally required (a Predicate) —
        // neither is statically mandatory, so both are widened to also accept null.
        age: { anyOf: [{ type: "number", minimum: 0, maximum: 150 }, { type: "null" }] },
        role: { type: "string", enum: ["admin", "member"] },
        promoCode: { anyOf: [{ type: "string" }, { type: "null" }] },
        tags: { type: "array", items: { type: "string" }, minItems: 0 },
      },
      required: ["email", "age", "role", "promoCode", "tags"],
    });
  });

  it("defaults to plain JSON Schema: optional fields keep their type and are left out of required", () => {
    const schema = object({
      email: string().email(),
      age: number().min(0).max(150).optional(),
      role: string().oneOf([v("admin"), v("member")]),
      promoCode: string().setRequired(eq(ref("role"), v("admin"))),
      tags: array(string()).min(0),
    });

    const expected = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      properties: {
        email: { type: "string", format: "email" },
        age: { type: "number", minimum: 0, maximum: 150 },
        role: { type: "string", enum: ["admin", "member"] },
        promoCode: { type: "string" },
        tags: { type: "array", items: { type: "string" }, minItems: 0 },
      },
      required: ["email", "role", "tags"],
      allOf: [
        {
          if: { properties: { role: { const: "admin" } }, required: ["role"] },
          then: { required: ["promoCode"] },
        },
      ],
    };

    expect(toStandardJsonSchema(schema)).toEqual(expected);
    expect(toStandardJsonSchema(schema, { strict: false })).toEqual(expected);
  });

  it("defaults to errorMode 'warn' for unresolvable rule values", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const schema = string().min(ref("minLength"));

    expect(toStandardJsonSchema(schema)).toEqual({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "string",
    });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("throws when errorMode is 'throw' and a rule value is unresolvable", () => {
    const schema = string().min(ref("minLength"));

    expect(() => toStandardJsonSchema(schema, { errorMode: "throw" })).toThrow();
  });

  it("prefixes each warning with the path of the field it's about", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const schema = object({
      travel: object({ kilometers: number().min(ref("$.policy.minKilometers")) }),
      extras: array(number().min(ref("$.policy.minExtra"))),
    });

    toStandardJsonSchema(schema);

    expect(warn.mock.calls).toEqual([
      [
        `[@dynz/to-json-schema] $.travel.kilometers: "min" rule with a non-static value cannot be converted to JSON Schema.`,
      ],
      [`[@dynz/to-json-schema] $.extras.[]: "min" rule with a non-static value cannot be converted to JSON Schema.`],
    ]);
    warn.mockRestore();
  });

  it("uses $ as the path for an issue on the root schema", () => {
    const schema = string().min(ref("minLength"));

    expect(() => toStandardJsonSchema(schema, { errorMode: "throw" })).toThrow(
      `$: "min_length" rule with a non-static value cannot be converted to JSON Schema.`
    );
  });

  it("includes the path in the error message when errorMode is 'throw'", () => {
    const schema = object({ extras: array(number().min(ref("$.policy.minExtra"))) });

    expect(() => toStandardJsonSchema(schema, { errorMode: "throw" })).toThrow(
      `$.extras.[]: "min" rule with a non-static value cannot be converted to JSON Schema.`
    );
  });

  it("derives the path of a discriminated-union member field from the union's path", () => {
    const schema = object({
      payment: discriminatedUnion("kind", [{ kind: "card", number: string().min(ref("$.policy.minLength")) }]),
    });

    expect(() => toStandardJsonSchema(schema, { errorMode: "throw" })).toThrow(
      `$.payment.number: "min_length" rule with a non-static value cannot be converted to JSON Schema.`
    );
  });

  it("defaults to mode 'input', omitting expression fields", () => {
    const schema = object({
      name: string(),
      fullName: { type: "expression", value: v(1) },
    });

    expect(toStandardJsonSchema(schema)).toEqual({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
    });
  });

  it("includes expression fields when mode is 'output'", () => {
    const schema = object({
      name: string(),
      fullName: { type: "expression", value: v(1) },
    });

    expect(toStandardJsonSchema(schema, { mode: "output" })).toEqual({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      properties: { name: { type: "string" }, fullName: {} },
      required: ["name", "fullName"],
    });
  });

  it("defaults to unionKeyword 'oneOf' for a discriminated union", () => {
    const schema = discriminatedUnion("kind", [
      { kind: "email", value: string() },
      { kind: "phone", value: string() },
    ]);

    expect(toStandardJsonSchema(schema)).toEqual({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      oneOf: [
        {
          type: "object",
          properties: { kind: { const: "email" }, value: { type: "string" } },
          required: ["kind", "value"],
        },
        {
          type: "object",
          properties: { kind: { const: "phone" }, value: { type: "string" } },
          required: ["kind", "value"],
        },
      ],
    });
  });

  it("honors strict: true on each member of a discriminated union", () => {
    const schema = discriminatedUnion("kind", [
      { kind: "email", value: string() },
      { kind: "phone", value: string() },
    ]);

    expect(toStandardJsonSchema(schema, { strict: true })).toEqual({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      oneOf: [
        {
          type: "object",
          additionalProperties: false,
          properties: { kind: { const: "email", type: "string" }, value: { type: "string" } },
          required: ["kind", "value"],
        },
        {
          type: "object",
          additionalProperties: false,
          properties: { kind: { const: "phone", type: "string" }, value: { type: "string" } },
          required: ["kind", "value"],
        },
      ],
    });
  });

  it("switches to anyOf for a discriminated union when unionKeyword is 'anyOf'", () => {
    const schema = discriminatedUnion("kind", [
      { kind: "email", value: string() },
      { kind: "phone", value: string() },
    ]);

    const result = toStandardJsonSchema(schema, { unionKeyword: "anyOf" });

    expect(result.oneOf).toBeUndefined();
    expect(result.anyOf).toHaveLength(2);
  });

  it("infers type from a literal's value under strict mode", () => {
    expect(toStandardJsonSchema(literal("admin"), { strict: true })).toEqual({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      const: "admin",
      type: "string",
    });
    expect(toStandardJsonSchema(literal(null), { strict: true })).toEqual({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      const: null,
      type: "null",
    });
    expect(toStandardJsonSchema(literal("admin"))).toEqual({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      const: "admin",
    });
  });
});
