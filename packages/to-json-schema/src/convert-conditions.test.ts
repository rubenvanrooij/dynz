import Ajv2020 from "ajv/dist/2020";
import {
  type ConditionalRuleCase,
  and,
  array,
  boolean,
  date,
  discriminatedUnion,
  eq,
  gt,
  gte,
  isIn,
  isNotIn,
  lt,
  lte,
  matches,
  neq,
  number,
  object,
  options,
  or,
  type Schema,
  SchemaType,
  string,
  sum,
  v,
  validate,
} from "dynz";
import { ref } from "dynz";
import { describe, expect, it, vi } from "vitest";
import { toStandardJsonSchema } from "./to-standard-json-schema";

const ajv = new Ajv2020({ strict: false });

/** An optional string field with one `conditional` rule of several cases (no fluent builder for that). */
function optionalString(cases: ConditionalRuleCase[]): Schema {
  return { type: SchemaType.STRING, required: false, rules: [{ type: "conditional", cases }] };
}

/**
 * Checks that Ajv, on the generated JSON Schema, and dynz's `validate()` accept and reject the
 * same payloads. `errorMode: "throw"` makes sure nothing was left out of the conversion.
 */
async function expectAgreement(schema: Schema, payloads: Record<string, unknown>[]) {
  const isValid = ajv.compile(toStandardJsonSchema(schema, { errorMode: "throw" }));

  const results = await Promise.all(
    payloads.map(async (payload) => ({
      payload,
      jsonSchema: isValid(payload),
      dynz: (await validate(schema, undefined, payload)).success,
    }))
  );

  for (const result of results) {
    expect({ payload: result.payload, jsonSchema: result.jsonSchema }).toEqual({
      payload: result.payload,
      jsonSchema: result.dynz,
    });
  }

  // Each set must exercise both outcomes, or it proves little.
  expect(new Set(results.map((result) => result.dynz))).toEqual(new Set([true, false]));
}

describe("included predicates", () => {
  const schema = object({
    category: options(["food", "other"]).optional(),
    categoryDetails: string().setIncluded(eq(ref("category"), v("other"))),
  });

  it("produces the if / then / else from the issue on the parent object", () => {
    expect(toStandardJsonSchema(schema).allOf).toEqual([
      {
        if: { properties: { category: { const: "other" } }, required: ["category"] },
        then: { required: ["categoryDetails"] },
        else: { not: { required: ["categoryDetails"] } },
      },
    ]);
  });

  it("agrees with validate()", async () => {
    await expectAgreement(schema, [
      {},
      { category: "food" },
      { category: "food", categoryDetails: "x" },
      { category: "other" },
      { category: "other", categoryDetails: "x" },
      { categoryDetails: "x" },
    ]);
  });

  it("leaves out then when the included field is optional", async () => {
    const optional = object({
      category: string().optional(),
      details: string()
        .optional()
        .setIncluded(eq(ref("category"), v("other"))),
    });

    expect(toStandardJsonSchema(optional).allOf).toEqual([
      {
        if: { properties: { category: { const: "other" } }, required: ["category"] },
        else: { not: { required: ["details"] } },
      },
    ]);
    await expectAgreement(optional, [{}, { category: "other" }, { category: "other", details: "x" }, { details: "x" }]);
  });

  it("nests a required predicate inside an included predicate", async () => {
    const nested = object({
      category: string().optional(),
      urgent: boolean().optional(),
      details: string()
        .setIncluded(eq(ref("category"), v("other")))
        .setRequired(eq(ref("urgent"), v(true))),
    });

    await expectAgreement(nested, [
      {},
      { details: "x" },
      { category: "other" },
      { category: "other", urgent: true },
      { category: "other", urgent: true, details: "x" },
      { category: "other", urgent: false },
      { category: "food", urgent: true },
    ]);
  });
});

describe("required predicates", () => {
  const schema = object({
    role: string().optional(),
    promoCode: string().setRequired(eq(ref("role"), v("admin"))),
  });

  it("produces if / then: { required }", () => {
    expect(toStandardJsonSchema(schema).allOf).toEqual([
      {
        if: { properties: { role: { const: "admin" } }, required: ["role"] },
        then: { required: ["promoCode"] },
      },
    ]);
  });

  it("agrees with validate()", async () => {
    await expectAgreement(schema, [{}, { role: "member" }, { role: "admin" }, { role: "admin", promoCode: "x" }]);
  });

  it("emits nothing for a field with a default, which meets required either way", async () => {
    const withDefault = object({
      role: string().optional(),
      promoCode: string()
        .setRequired(eq(ref("role"), v("admin")))
        .setDefault("none"),
    });

    expect(toStandardJsonSchema(withDefault).allOf).toBeUndefined();
    await expectAgreement(object({ ...withDefault.fields, n: number().max(1).optional() }), [
      { role: "admin" },
      { role: "admin", promoCode: "x" },
      { role: "admin", n: 2 },
    ]);
  });

  it("counts a predicate without a result as true, as dynz does", async () => {
    // gt on a missing field has no result, so dynz requires the field.
    const unresolved = object({
      amount: number().optional(),
      reason: string().setRequired(gt(ref("amount"), v(100))),
    });

    await expectAgreement(unresolved, [
      {},
      { reason: "x" },
      { amount: 50 },
      { amount: 150 },
      { amount: 150, reason: "x" },
    ]);
  });
});

describe("conditional rules", () => {
  const schema = object({
    country: string().optional(),
    zip: string()
      .optional()
      .when(eq(ref("country"), v("US")), (b) => b.min(5))
      .when(eq(ref("country"), v("CA")), (b) => b.min(6)),
  });

  it("produces if / then with the converted rule", () => {
    const converted = object({
      country: string().optional(),
      zip: string()
        .optional()
        .when(eq(ref("country"), v("US")), (b) => b.min(5)),
    });

    expect(toStandardJsonSchema(converted).allOf).toEqual([
      {
        if: { properties: { country: { const: "US" } }, required: ["country"] },
        then: { properties: { zip: { minLength: 5 } } },
      },
    ]);
  });

  it("agrees with validate()", async () => {
    await expectAgreement(schema, [
      {},
      { zip: "1" },
      { country: "US", zip: "1234" },
      { country: "US", zip: "12345" },
      { country: "CA", zip: "12345" },
      { country: "CA", zip: "123456" },
      { country: "NL", zip: "1" },
    ]);
  });

  it("applies only the first matching case, as dynz does", async () => {
    const firstMatch = object({
      amount: number(),
      note: optionalString([
        { when: gt(ref("amount"), v(100)), then: { type: "min_length", min: v(2) } },
        { when: gt(ref("amount"), v(10)), then: { type: "max_length", max: v(1) } },
      ]),
    });

    await expectAgreement(firstMatch, [
      { amount: 500, note: "ab" },
      { amount: 500, note: "a" },
      { amount: 50, note: "a" },
      { amount: 50, note: "ab" },
      { amount: 5, note: "abc" },
    ]);
  });
});

describe("predicates", () => {
  const cases: [string, Schema, Record<string, unknown>[]][] = [
    [
      "and",
      object({
        a: string().optional(),
        b: number().optional(),
        x: string().setRequired(and(eq(ref("a"), v("y")), gt(ref("b"), v(1)))),
      }),
      [{}, { a: "y" }, { a: "y", b: 2 }, { a: "y", b: 2, x: "x" }, { a: "n", b: 2 }],
    ],
    [
      "or",
      object({
        a: string().optional(),
        b: number().optional(),
        x: string().setRequired(or(eq(ref("a"), v("y")), gt(ref("b"), v(1)))),
      }),
      [{}, { a: "y" }, { b: 2 }, { b: 2, x: "x" }, { a: "n", b: 0 }],
    ],
    [
      "eq",
      object({ a: number().optional(), x: string().setRequired(eq(ref("a"), v(1))) }),
      [{}, { a: 1 }, { a: 1, x: "x" }, { a: 2 }],
    ],
    [
      "eq with the static value on the left",
      object({ a: number().optional(), x: string().setRequired(eq(v(1), ref("a"))) }),
      [{}, { a: 1 }, { a: 1, x: "x" }, { a: 2 }],
    ],
    [
      "neq",
      object({ a: string().optional(), x: string().setRequired(neq(ref("a"), v("y"))) }),
      [{}, { x: "x" }, { a: "y" }, { a: "n" }, { a: "n", x: "x" }],
    ],
    [
      "in",
      object({ a: string().optional(), x: string().setRequired(isIn(ref("a"), v(["p", "q"]))) }),
      [{}, { a: "p" }, { a: "q", x: "x" }, { a: "r" }],
    ],
    [
      "nin",
      object({ a: string().optional(), x: string().setRequired(isNotIn(ref("a"), v(["p", "q"]))) }),
      [{}, { x: "x" }, { a: "p" }, { a: "r" }, { a: "r", x: "x" }],
    ],
    [
      "gt",
      object({ a: number().optional(), x: string().setIncluded(gt(ref("a"), v(10))) }),
      [{}, { x: "x" }, { a: 10 }, { a: 10, x: "x" }, { a: 11 }, { a: 11, x: "x" }],
    ],
    [
      "gte",
      object({ a: number().optional(), x: string().setIncluded(gte(ref("a"), v(10))) }),
      [{ a: 9 }, { a: 9, x: "x" }, { a: 10 }, { a: 10, x: "x" }],
    ],
    [
      "lt",
      object({ a: number().optional(), x: string().setIncluded(lt(ref("a"), v(10))) }),
      [{ a: 10 }, { a: 10, x: "x" }, { a: 9 }, { a: 9, x: "x" }],
    ],
    [
      "lte",
      object({ a: number().optional(), x: string().setIncluded(lte(ref("a"), v(10))) }),
      [{ a: 11 }, { a: 11, x: "x" }, { a: 10 }, { a: 10, x: "x" }],
    ],
    [
      "gt with the static value on the left",
      object({ a: number().optional(), x: string().setIncluded(gt(v(10), ref("a"))) }),
      [{ a: 10 }, { a: 10, x: "x" }, { a: 9 }, { a: 9, x: "x" }],
    ],
    [
      "matches",
      object({ a: string().optional(), x: string().setRequired(matches(ref("a"), v("[0-9]+"))) }),
      [{}, { x: "x" }, { a: "123" }, { a: "123", x: "x" }, { a: "12a" }],
    ],
    [
      "a reference to a field with a default",
      object({
        plan: string().setDefault("paid"),
        invoice: string().setRequired(eq(ref("plan"), v("paid"))),
      }),
      [{}, { invoice: "x" }, { plan: "free" }, { plan: "paid" }, { plan: "paid", invoice: "x" }],
    ],
    [
      "an absolute reference to a sibling",
      object({ a: string().optional(), x: string().setRequired(eq(ref("$.a"), v("y"))) }),
      [{}, { a: "y" }, { a: "y", x: "x" }],
    ],
  ];

  it.each(cases)("%s: agrees with validate()", async (_, schema, payloads) => {
    await expectAgreement(schema, payloads);
  });
});

describe("placement", () => {
  it("puts conditions on the nested object that holds the fields", async () => {
    const schema = object({
      shipping: object({
        method: string(),
        address: string().setRequired(eq(ref("method"), v("post"))),
      }),
    });

    const jsonSchema = toStandardJsonSchema(schema);
    expect(jsonSchema.allOf).toBeUndefined();
    expect(jsonSchema.properties?.shipping?.allOf).toHaveLength(1);
    await expectAgreement(schema, [
      { shipping: { method: "pickup" } },
      { shipping: { method: "post" } },
      { shipping: { method: "post", address: "x" } },
    ]);
  });

  it("doesn't require a field below an optional object, which dynz never requires there", async () => {
    const schema = object({
      shipping: object({
        method: string(),
        address: string().setRequired(eq(ref("method"), v("post"))),
        note: string().setIncluded(eq(ref("method"), v("post"))),
      }).optional(),
    });

    expect(toStandardJsonSchema(schema).properties?.shipping?.allOf).toEqual([
      {
        if: { properties: { method: { const: "post" } }, required: ["method"] },
        else: { not: { required: ["note"] } },
      },
    ]);
    await expectAgreement(schema, [
      {},
      { shipping: { method: "post" } },
      { shipping: { method: "post", address: "x", note: "x" } },
      { shipping: { method: "pickup", note: "x" } },
    ]);
  });

  it("doesn't require a field in the objects of an optional array", async () => {
    const schema = object({
      items: array(
        object({
          kind: string(),
          label: string().setRequired(eq(ref("kind"), v("named"))),
        })
      ).optional(),
      count: number().max(1).optional(),
    });

    expect(toStandardJsonSchema(schema).properties?.items?.items?.allOf).toBeUndefined();
    await expectAgreement(schema, [{ items: [{ kind: "named" }] }, { items: [{ kind: "plain" }] }, { count: 2 }]);
  });

  it("doesn't require a field of a root object that is itself optional", async () => {
    const schema = {
      ...object({ a: string().optional(), x: string().setRequired(eq(ref("a"), v("y"))) }),
      required: false,
    };

    expect(toStandardJsonSchema(schema).allOf).toBeUndefined();
  });

  it("puts conditions on objects inside an array", async () => {
    const schema = object({
      items: array(
        object({
          kind: string(),
          label: string().setRequired(eq(ref("kind"), v("named"))),
        })
      ),
    });

    await expectAgreement(schema, [
      { items: [{ kind: "plain" }] },
      { items: [{ kind: "named" }] },
      { items: [{ kind: "plain" }, { kind: "named", label: "x" }] },
    ]);
  });

  it("puts conditions on the discriminated-union member", async () => {
    const schema = discriminatedUnion("type", [
      { type: "person", country: string(), ssn: string().setRequired(eq(ref("country"), v("US"))) },
      { type: "company", name: string() },
    ]);

    await expectAgreement(schema, [
      { type: "person", country: "NL" },
      { type: "person", country: "US" },
      { type: "person", country: "US", ssn: "x" },
      { type: "company", name: "x" },
    ]);
  });
});

describe("conditions that are reported and left out", () => {
  const unconverted: [string, Schema, string][] = [
    [
      "a reference compared with a reference",
      object({ a: string(), b: string(), x: string().setRequired(eq(ref("a"), ref("b"))) }),
      `$.x: "required" predicate can't be converted to JSON Schema: "eq" compares with a value that is not static.`,
    ],
    [
      "a transformer",
      object({ a: number(), x: string().setRequired(eq(sum(ref("a"), 1), v(2))) }),
      `$.x: "required" predicate can't be converted to JSON Schema: "eq" does not compare a field (a reference) with a static value.`,
    ],
    [
      "a reference to another object",
      object({
        settings: object({ mode: string() }),
        x: string().setRequired(eq(ref("settings.mode"), v("on"))),
      }),
      `$.x: "required" predicate can't be converted to JSON Schema: it references "settings.mode", which is not a field of the same object.`,
    ],
    [
      "an absolute reference to another object",
      object({
        settings: object({ mode: string() }),
        inner: object({ x: string().setIncluded(eq(ref("$.settings.mode"), v("on"))) }),
      }),
      `$.inner.x: "included" predicate can't be converted to JSON Schema: it references "$.settings.mode", which is not a field of the same object.`,
    ],
    [
      "a reference to a date field",
      object({ d: date(), x: string().setRequired(eq(ref("d"), v("2026-01-01"))) }),
      `$.x: "required" predicate can't be converted to JSON Schema: it references "d", a date field.`,
    ],
    [
      "a reference to a private field",
      object({ s: string().setPrivate(true), x: string().setRequired(eq(ref("s"), v("y"))) }),
      `$.x: "required" predicate can't be converted to JSON Schema: it references the private field "s".`,
    ],
    [
      "gt on a string field",
      object({ s: string(), x: string().setRequired(gt(ref("s"), v(1))) }),
      `$.x: "required" predicate can't be converted to JSON Schema: "gt" can only be converted between a number field and a number.`,
    ],
  ];

  it.each(unconverted)("reports %s and leaves it out", (_, schema, message) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(toStandardJsonSchema(schema).allOf).toBeUndefined();
      expect(warn).toHaveBeenCalledWith(`[@dynz/to-json-schema] ${message}`);
    } finally {
      warn.mockRestore();
    }
  });

  it("keeps the cases before an unconvertible case of a conditional rule", () => {
    const schema = object({
      a: number(),
      b: number(),
      x: optionalString([
        { when: eq(ref("a"), v(1)), then: { type: "min_length", min: v(2) } },
        { when: eq(ref("a"), ref("b")), then: { type: "min_length", min: v(3) } },
        { when: eq(ref("a"), v(3)), then: { type: "min_length", min: v(4) } },
      ]),
    });

    expect(() => toStandardJsonSchema(schema, { errorMode: "throw" })).toThrow(
      `$.x: "conditional" rule case can't be converted to JSON Schema: "eq" compares with a value that is not static. It and the 1 case(s) after it were left out.`
    );
    expect(toStandardJsonSchema(schema, { errorMode: "ignore" }).allOf).toEqual([
      {
        if: { properties: { a: { const: 1 } }, required: ["a"] },
        then: { properties: { x: { minLength: 2 } } },
      },
    ]);
  });

  it("reports conditions inside a private object, where dynz reads references as empty", () => {
    const schema = object({
      o: object({
        inner: object({ a: string().optional(), x: string().setRequired(eq(ref("a"), v("y"))) }),
      }).setPrivate(true),
    });

    expect(() => toStandardJsonSchema(schema, { errorMode: "throw" })).toThrow(
      `$.o.inner.x: "required" / "included" predicates and "conditional" rules inside a private value can't be converted to JSON Schema.`
    );
  });

  it("reports a conditional rule outside an object", () => {
    const schema = array(string().when(eq(ref("a"), v(1)), (b) => b.min(2)));

    expect(() => toStandardJsonSchema(schema, { errorMode: "throw" })).toThrow(
      `$.[]: "conditional" rule is only converted on a field of an object.`
    );
  });

  it("reports conditions under strict mode, which has no if / then", () => {
    const schema = object({ a: string(), x: string().setRequired(eq(ref("a"), v("y"))) });

    expect(() => toStandardJsonSchema(schema, { strict: true, errorMode: "throw" })).toThrow(
      `$.x: "required" / "included" predicates and "conditional" rules can't be expressed under strict mode`
    );
  });
});
