/**
 * The names the JSON Schema `type` keyword accepts.
 */
export type JsonSchemaTypeName = "string" | "number" | "integer" | "boolean" | "object" | "array" | "null";

/**
 * A JSON Schema (2020-12) document, as produced by `toStandardJsonSchema`.
 *
 * Keywords are typed the way JSON Schema and OpenAPI 3.1 define them, so the
 * result can be passed to libraries that take an OpenAPI 3.1 `SchemaObject`
 * (`openapi3-ts`, `@hono/zod-openapi`) or a 2020-12 schema
 * (`json-schema-typed`) without a cast. Keywords that are not listed fall
 * under the index signature.
 *
 * Extra `meta` entries are copied onto the schema as-is and are not checked.
 * A `meta` entry named after a listed keyword (for example `examples`) must
 * hold a value of that keyword's type, or the generated schema won't match
 * this type.
 */
export interface JsonSchema {
  $schema?: string;
  $id?: string;
  $ref?: string;
  $defs?: Record<string, JsonSchema>;
  title?: string;
  description?: string;
  deprecated?: boolean;
  readOnly?: boolean;
  writeOnly?: boolean;
  examples?: unknown[];
  default?: unknown;

  type?: JsonSchemaTypeName | JsonSchemaTypeName[];
  enum?: unknown[];
  const?: unknown;

  // Numbers
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  multipleOf?: number;

  // Strings
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  format?: string;
  contentMediaType?: string;
  contentEncoding?: string;

  // Arrays
  items?: JsonSchema;
  prefixItems?: JsonSchema[];
  contains?: JsonSchema;
  minItems?: number;
  maxItems?: number;
  uniqueItems?: boolean;

  // Objects
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: boolean | JsonSchema;
  propertyNames?: JsonSchema;
  minProperties?: number;
  maxProperties?: number;

  // Applicators
  allOf?: JsonSchema[];
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  not?: JsonSchema;

  [keyword: string]: unknown;
}

/**
 * The policy for handling schema kinds/rule values that cannot be
 * represented in JSON Schema.
 */
export type ErrorMode = "throw" | "warn" | "ignore";

/**
 * Whether the conversion targets the data a consumer sends in (`"input"`)
 * or the data dynz produces after validation (`"output"`). `expression`
 * schemas are computed/derived values that are never part of the input, so
 * in `"input"` mode they're silently removed from the generated schema; in
 * `"output"` mode they're included (using their best-effort mapping).
 */
export type ConversionMode = "input" | "output";

/**
 * The keyword used for a schema-selection union — `discriminatedUnion()`
 * members, and the plain/masked wrapper for `.setPrivate(true)` fields.
 */
export type UnionKeyword = "oneOf" | "anyOf";

export interface ConversionConfig {
  /**
   * Policy for handling unsupported/unresolvable rule values and schema
   * kinds. Defaults to `"warn"`.
   */
  errorMode?: ErrorMode;
  /**
   * Whether to convert for input or output data. Defaults to `"input"`.
   */
  mode?: ConversionMode;
  /**
   * Set to `true` for LLM structured outputs (OpenAI `strict: true`,
   * Anthropic's native structured output): every object node gets
   * `additionalProperties: false` and a complete `required` list — a
   * property that isn't otherwise mandatory has its schema widened to also
   * accept `null` (via `anyOf`), since strict mode has no other way to
   * express "may be absent". `literal()` fields (and the discriminator key
   * of a `discriminatedUnion()`) also get an inferred `type`, which strict
   * mode requires everywhere.
   *
   * Defaults to `false`: the plain JSON Schema of the dynz schema, where an
   * optional property is left out of `required` and keeps its own type.
   * Use that for OpenAPI documents, request validation and MCP tool input.
   */
  strict?: boolean;
  /**
   * The keyword used for every schema-selection union this package emits
   * — `discriminatedUnion()` members, and the plain/masked wrapper for
   * `.setPrivate(true)` fields. Some strict-mode consumers (e.g.
   * Anthropic's structured output) reject `oneOf` outright and require
   * `anyOf`. Defaults to `"oneOf"`.
   */
  unionKeyword?: UnionKeyword;
}

export interface ConversionContext {
  /**
   * The path of the schema node being converted, in dynz notation (`$`,
   * `$.user.name`, `$.tags.[]`), so it works with `findSchemaByPath()` and
   * matches the paths in `validate()` errors. Prefixed to every reported issue.
   */
  readonly path: string;
  readonly errorMode: ErrorMode;
  readonly mode: ConversionMode;
  readonly strict: boolean;
  readonly unionKeyword: UnionKeyword;
  /**
   * Whether the node is a field of an object. Its `required` / `included` predicates and
   * `conditional` rules are then converted by that object, as `if` / `then` on the object.
   */
  readonly conditionsOnParent?: boolean;
  /**
   * Whether the node and all its ancestors are statically required. dynz only requires a field
   * when every ancestor is required, so conditions only add `required` where this holds.
   * `undefined` means `true`.
   */
  readonly ancestorsRequired?: boolean;
  /** Whether the node or an ancestor is private. `undefined` means `false`. */
  readonly underPrivate?: boolean;
}
