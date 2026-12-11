import { array, discriminatedUnion, literal, number, object, string } from "dynz";
import type { JSONSchema } from "json-schema-typed";
import type { SchemaObject } from "openapi3-ts/oas31";
import { describe, expect, expectTypeOf, it } from "vitest";
import { toStandardJsonSchema } from "./to-standard-json-schema";
import type { JsonSchema, JsonSchemaTypeName } from "./types";

/**
 * `toStandardJsonSchema` returns a `JsonSchema` that libraries taking a JSON Schema or an
 * OpenAPI 3.1 schema accept as-is. These are compile-time assertions: a regression shows
 * up as a type error in `pnpm test` / `pnpm check-types`, not as a failing `expect`.
 */
describe("JsonSchema type", () => {
  const schema = object({
    name: string().min(1),
    age: number().optional(),
    tags: array(string()),
    pet: discriminatedUnion("kind", [
      { kind: "cat", lives: number() },
      { kind: "dog", breed: string() },
    ]),
    version: literal(1),
  });

  it("types `type` as the JSON Schema type names", () => {
    expectTypeOf<JsonSchema["type"]>().toEqualTypeOf<JsonSchemaTypeName | JsonSchemaTypeName[] | undefined>();
    expectTypeOf<JsonSchemaTypeName>().toEqualTypeOf<
      "string" | "number" | "integer" | "boolean" | "object" | "array" | "null"
    >();
  });

  it("types nested schemas as JsonSchema", () => {
    expectTypeOf<JsonSchema["properties"]>().toEqualTypeOf<Record<string, JsonSchema> | undefined>();
    expectTypeOf<JsonSchema["items"]>().toEqualTypeOf<JsonSchema | undefined>();
    expectTypeOf<JsonSchema["anyOf"]>().toEqualTypeOf<JsonSchema[] | undefined>();
    expectTypeOf<JsonSchema["oneOf"]>().toEqualTypeOf<JsonSchema[] | undefined>();
    expectTypeOf<JsonSchema["additionalProperties"]>().toEqualTypeOf<boolean | JsonSchema | undefined>();
    expectTypeOf<JsonSchema["required"]>().toEqualTypeOf<string[] | undefined>();
  });

  it("is assignable to an OpenAPI 3.1 SchemaObject (openapi3-ts, used by @hono/zod-openapi)", () => {
    const result = toStandardJsonSchema(schema);
    const openApiSchema: SchemaObject = result;

    expectTypeOf<JsonSchema>().toExtend<SchemaObject>();
    expect(openApiSchema).toBe(result);
  });

  it("is assignable to a JSON Schema 2020-12 schema (json-schema-typed)", () => {
    const result = toStandardJsonSchema(schema);
    const jsonSchema: JSONSchema = result;

    expectTypeOf<JsonSchema>().toExtend<JSONSchema>();
    expect(jsonSchema).toBe(result);
  });
});
