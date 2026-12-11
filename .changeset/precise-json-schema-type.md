---
"@dynz/to-json-schema": minor
---

`JsonSchema`, the type `toStandardJsonSchema` returns, types its keywords the way JSON Schema 2020-12 and OpenAPI 3.1 define them. The result can be passed to an OpenAPI 3.1 `SchemaObject` (`openapi3-ts`, `@hono/zod-openapi`) or a `json-schema-typed` schema without a cast.

- `type` is one of `"string" | "number" | "integer" | "boolean" | "object" | "array" | "null"`, or an array of those. The union is exported as `JsonSchemaTypeName`.
- `anyOf`, `additionalProperties`, `$defs`, `prefixItems` and `propertyNames` are typed as nested `JsonSchema`s, next to the keywords that already were.

**BREAKING (types only):** code that assigns an arbitrary `string` to `type` on a `JsonSchema` no longer compiles. The generated schemas are unchanged.
