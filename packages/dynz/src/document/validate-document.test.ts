import { describe, expect, it } from "vitest";
import coercion from "../../../../spec/conformance/cases/coercion.json";
import conditions from "../../../../spec/conformance/cases/conditions.json";
import requiredAndDefaults from "../../../../spec/conformance/cases/required-and-defaults.json";
import rules from "../../../../spec/conformance/cases/rules.json";
import structure from "../../../../spec/conformance/cases/structure.json";
import types from "../../../../spec/conformance/cases/types.json";
import validationOrder from "../../../../spec/conformance/cases/validation-order.json";
import { eq, v } from "../functions";
import { ref } from "../reference";
import { array, discriminatedUnion, number, object, string } from "../schemas";
import { serialize } from "../serialize";
import { validateDynzDocument } from "./validate-document";

const groups = [coercion, conditions, requiredAndDefaults, rules, structure, types, validationOrder] as {
  cases: { description: string; schema: unknown }[];
}[];

const check = (doc: unknown) => validateDynzDocument(JSON.stringify(doc));
const errorsOf = (doc: unknown) => {
  const result = check(doc);
  return result.valid ? [] : result.errors;
};

describe("validateDynzDocument", () => {
  it("accepts every schema in the conformance suite", () => {
    for (const testCase of groups.flatMap((g) => g.cases)) {
      expect(errorsOf(testCase.schema), testCase.description).toEqual([]);
    }
  });

  it("accepts serialized fluent builders", () => {
    const schema = object({
      name: string().min(2),
      age: number().when(eq(ref("name"), v("x")), (b) => b.min(v(18))),
      tags: array(string()),
      contact: discriminatedUnion("kind", [
        { kind: "email", address: string().email() },
        { kind: "phone", number: string() },
      ]),
    });
    expect(validateDynzDocument(serialize(schema))).toMatchObject({ valid: true });
  });

  it("accepts a supported $dynz on the root", () => {
    expect(check({ $dynz: "0.1", type: "string" }).valid).toBe(true);
  });

  it("returns the parsed document", () => {
    expect(check({ type: "string" })).toEqual({ valid: true, document: { type: "string" } });
  });

  it.each([
    ["invalid JSON", "{", "$"],
    ["non-object root", "[]", "$"],
  ])("rejects %s", (_, json, path) => {
    const result = validateDynzDocument(json);
    expect(result.valid).toBe(false);
    expect(!result.valid && result.errors[0]?.path).toBe(path);
  });

  it.each<[string, unknown, string]>([
    ["unknown schema type", { type: "text" }, "$.type"],
    ["missing type", { fields: {} }, "$.type"],
    ["unsupported version", { $dynz: "1.0", type: "string" }, "$.$dynz"],
    ["$dynz below the root", { type: "array", schema: { $dynz: "0.1", type: "string" } }, "$.schema.$dynz"],
    ["object without fields", { type: "object" }, "$.fields"],
    ["invalid nested field", { type: "object", fields: { a: { type: "nope" } } }, "$.fields.a.type"],
    ["array without schema", { type: "array" }, "$"],
    ["enum with object values", { type: "enum", enum: { A: {} } }, "$.enum.A"],
    ["options entry without enabled", { type: "options", options: [{ value: 1 }] }, "$.options[0]"],
    ["literal with object value", { type: "literal", value: {} }, "$.value"],
    ["empty union", { type: "discriminated_union", key: "k", schemas: [] }, "$.schemas"],
    [
      "union member without discriminator",
      { type: "discriminated_union", key: "k", schemas: [{ a: { type: "string" } }] },
      "$.schemas[0].k",
    ],
    ["expression without value", { type: "expression" }, "$"],
    ["static without value", { type: "expression", value: { type: "st" } }, "$.value"],
    ["reserved predicate type", { type: "string", required: { type: "_dref" } }, "$.required.type"],
    ["non-boolean private", { type: "string", private: "yes" }, "$.private"],
    ["coerce on enum", { type: "enum", enum: {}, coerce: true }, "$.coerce"],
    ["rules on literal", { type: "literal", value: 1, rules: [] }, "$.rules"],
    ["unknown rule type", { type: "string", rules: [{ type: "minlength" }] }, "$.rules[0].type"],
    [
      "inapplicable rule",
      { type: "string", rules: [{ type: "min", min: { type: "st", value: 1 } }] },
      "$.rules[0].type",
    ],
    [
      "nested conditional",
      {
        type: "number",
        rules: [
          {
            type: "conditional",
            cases: [{ when: { type: "eq" }, then: { type: "conditional", cases: [] } }],
          },
        ],
      },
      "$.rules[0].cases[0].then.type",
    ],
    [
      "inapplicable rule inside conditional",
      { type: "number", rules: [{ type: "conditional", cases: [{ when: { type: "eq" }, then: { type: "email" } }] }] },
      "$.rules[0].cases[0].then.type",
    ],
    ["field name needing quotes", { type: "object", fields: { "a-b": { type: 1 } } }, '$.fields["a-b"].type'],
  ])("rejects %s", (_, doc, path) => {
    expect(errorsOf(doc).map((e) => e.path)).toContain(path);
  });

  it("reports every error, not just the first", () => {
    const errors = errorsOf({ type: "object", fields: { a: { type: "x" }, b: { type: "y" } } });
    expect(errors.map((e) => e.path)).toEqual(["$.fields.a.type", "$.fields.b.type"]);
  });
});
