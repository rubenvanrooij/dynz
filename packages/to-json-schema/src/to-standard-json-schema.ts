import type { Schema } from "dynz";
import { convertSchema } from "./convert-schema";
import type { ConversionConfig, JsonSchema } from "./types";

/**
 * Converts a dynz schema to a standard JSON Schema (2020-12) document.
 *
 * Rule values that depend on runtime data (references, predicates,
 * transformers) and schema kinds without a JSON Schema equivalent are
 * handled according to `config.errorMode` (default `"warn"`). Whether
 * `expression` fields are included is controlled by `config.mode`
 * (default `"input"`, which omits them). By default the result is the plain
 * JSON Schema of the dynz schema, for OpenAPI documents, request validation
 * or MCP tool input. Pass `config.strict: true` for output that LLM
 * structured-output "strict" modes (OpenAI, Anthropic) accept.
 * `config.unionKeyword` (default `"oneOf"`) controls whether schema-selection
 * unions use `oneOf` or `anyOf`.
 *
 * `required` / `included` predicates and `conditional` rules of object fields
 * become `if` / `then` / `else` in the object's `allOf` when their predicates
 * compare sibling fields with static values. Other conditions are reported
 * and left out, and so are all conditions under `strict`.
 */
export function toStandardJsonSchema<T extends Schema>(schema: T, config: ConversionConfig = {}): JsonSchema {
  const jsonSchema = convertSchema(schema, {
    path: "$",
    errorMode: config.errorMode ?? "warn",
    mode: config.mode ?? "input",
    strict: config.strict ?? false,
    unionKeyword: config.unionKeyword ?? "oneOf",
    ancestorsRequired: schema.required === undefined || schema.required === true,
    underPrivate: schema.private === true,
  });
  return { $schema: "https://json-schema.org/draft/2020-12/schema", ...jsonSchema };
}
