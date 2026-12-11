import { type OptionsValue, type Predicate, type Schema, SchemaType } from "dynz";
import { convertPredicate, holdsByDefault, type PredicateScope } from "./convert-predicate";
import { applyRule, applyRules } from "./convert-rules";
import { reportIssue } from "./report-issue";
import type { ConversionContext, JsonSchema, JsonSchemaTypeName } from "./types";

function isMandatory(schema: Schema): boolean {
  const isIncluded = schema.included === undefined || schema.included === true;
  const isRequired = schema.required === undefined || schema.required === true;
  // dynz fills in a static default when a field is left empty (satisfies `required`
  // too — see withDefault), so a field with a default can be omitted from the
  // document. Listing it in `required` anyway contradicts `default`, which every
  // JSON Schema / OpenAPI consumer reads as "omit me and this is what you get".
  const hasDefault = "default" in schema && schema.default !== undefined;
  return isIncluded && isRequired && !hasDefault;
}

/**
 * The JSON Schema type name of a JSON value, or `undefined` for values JSON
 * can't represent (`undefined`, functions, symbols, bigints).
 */
function jsonTypeOf(value: string | number | boolean | null): JsonSchemaTypeName;
function jsonTypeOf(value: unknown): JsonSchemaTypeName | undefined;
function jsonTypeOf(value: unknown): JsonSchemaTypeName | undefined {
  if (value === null) {
    return "null";
  }
  if (Array.isArray(value)) {
    return "array";
  }
  switch (typeof value) {
    case "string":
      return "string";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "object":
      return "object";
    default:
      return undefined;
  }
}

function applyEnumValues(jsonSchema: JsonSchema, values: unknown[]): void {
  jsonSchema.enum = values;
  const types = Array.from(new Set(values.map(jsonTypeOf))).filter((type) => type !== undefined);
  if (types.length === 1) {
    jsonSchema.type = types[0];
  } else if (types.length > 1) {
    jsonSchema.type = types;
  }
}

function collectOptionValues(options: OptionsValue, context: ConversionContext): unknown[] {
  const values: unknown[] = [];

  for (const option of options) {
    if (typeof option !== "object") {
      values.push(option);
      continue;
    }

    if (option.enabled === false) {
      continue;
    }

    if (typeof option.enabled === "object") {
      reportIssue(
        context,
        `An "options" entry has a predicate-based "enabled" flag; whether it's enabled can't be determined statically, so it was included in the JSON Schema "enum" anyway.`
      );
    }

    values.push(option.value);
  }

  return values;
}

function isSchema(value: Schema | string | number | boolean): value is Schema {
  return typeof value === "object" && value !== null && "type" in value;
}

/**
 * Wraps a property's schema so it also accepts `null` — strict mode's only
 * way to express "may be absent", since every property must be listed in
 * `required`.
 */
function withNullable(jsonSchema: JsonSchema): JsonSchema {
  return { anyOf: [jsonSchema, { type: "null" }] };
}

/**
 * A `const` node, paired with its inferred `type` under `strict` (strict
 * mode requires `type` everywhere; a bare `const` has none otherwise).
 */
function constNode(value: string | number | boolean | null, strict: boolean): JsonSchema {
  return strict ? { const: value, type: jsonTypeOf(value) } : { const: value };
}

/**
 * Converts a set of object fields into `properties`/`required`, shared by
 * the OBJECT case and each `discriminatedUnion()` member. Under `strict`,
 * every non-omitted field is listed in `required` — one that isn't
 * otherwise mandatory has its schema widened to also accept `null`.
 */
function convertObjectFields(
  fields: Record<string, Schema>,
  context: ConversionContext
): { properties: Record<string, JsonSchema>; required: string[]; conditions: JsonSchema[] } {
  const properties: Record<string, JsonSchema> = {};
  const required: string[] = [];
  const conditions: JsonSchema[] = [];
  const scope: PredicateScope = { fields, objectPath: context.path };
  const requiredHere = context.ancestorsRequired !== false;
  const privateHere = context.underPrivate === true;

  for (const [key, fieldSchema] of Object.entries(fields)) {
    if (shouldOmitField(fieldSchema, context)) {
      continue;
    }

    const fieldContext: ConversionContext = {
      ...context,
      path: `${context.path}.${key}`,
      conditionsOnParent: true,
      ancestorsRequired: requiredHere && (fieldSchema.required === undefined || fieldSchema.required === true),
      underPrivate: privateHere || fieldSchema.private === true,
    };
    const propertySchema = convertSchema(fieldSchema, fieldContext);
    const mandatory = isMandatory(fieldSchema);

    properties[key] = context.strict && !mandatory ? withNullable(propertySchema) : propertySchema;
    if (mandatory || context.strict) {
      required.push(key);
    }

    conditions.push(...convertFieldConditions(key, fieldSchema, { ...scope, requiredHere, privateHere }, fieldContext));
  }

  return { properties, required, conditions };
}

/**
 * The siblings of a field, and whether the object holding them and all its ancestors are
 * required, so that dynz can require the field at all.
 */
type FieldScope = PredicateScope & { requiredHere: boolean; privateHere: boolean };

function isPredicate(value: boolean | Predicate | undefined): value is Predicate {
  return typeof value === "object";
}

/**
 * The `required` / `included` predicates and `conditional` rules of an object field, as
 * `if` / `then` / `else` schemas for the object that holds the field. Only predicates over
 * sibling fields are converted; anything else is reported and left out.
 */
function convertFieldConditions(
  key: string,
  schema: Schema,
  scope: FieldScope,
  context: ConversionContext
): JsonSchema[] {
  const hasConditions =
    isPredicate(schema.included) ||
    isPredicate(schema.required) ||
    (schema.rules ?? []).some((rule) => rule.type === "conditional");

  if (!hasConditions) {
    return [];
  }

  if (context.strict) {
    // Strict mode lists every field in `required` and has no `if` / `then`.
    reportIssue(
      context,
      `"required" / "included" predicates and "conditional" rules can't be expressed under strict mode and were left out of the JSON Schema.`
    );
    return [];
  }

  if (scope.privateHere) {
    // dynz reads references inside a private value without unwrapping it, so they have no value there.
    reportIssue(
      context,
      `"required" / "included" predicates and "conditional" rules inside a private value can't be converted to JSON Schema.`
    );
    return [];
  }

  const presence = convertPresenceCondition(key, schema, scope, context);
  const rules = (schema.rules ?? []).flatMap((rule) =>
    rule.type === "conditional" ? convertConditionalRule(key, schema, rule.cases, scope, context) : []
  );

  return [...(presence ? [presence] : []), ...rules];
}

/**
 * The condition under which the field must be present (`required`) or absent (not `included`).
 */
function convertPresenceCondition(
  key: string,
  schema: Schema,
  scope: FieldScope,
  context: ConversionContext
): JsonSchema | undefined {
  const requiredWhenIncluded = convertRequiredCondition(key, schema, scope, context);

  if (!isPredicate(schema.included)) {
    return requiredWhenIncluded;
  }

  const included = convertPredicate(schema.included, scope);
  if (!included.ok) {
    reportIssue(context, `"included" predicate can't be converted to JSON Schema: ${included.reason}.`);
    return undefined;
  }

  return {
    if: holdsByDefault(included.schema),
    ...(requiredWhenIncluded ? { then: requiredWhenIncluded } : {}),
    else: { not: { required: [key] } },
  };
}

/** The condition under which an included field must be present, if it isn't always or never. */
function convertRequiredCondition(
  key: string,
  schema: Schema,
  scope: FieldScope,
  context: ConversionContext
): JsonSchema | undefined {
  // A default fills in a missing value, so `required` is met either way. Below an optional
  // object or array, dynz never requires a field (its `required` check walks every ancestor),
  // so requiring it here would reject payloads that validate() accepts.
  if (("default" in schema && schema.default !== undefined) || !scope.requiredHere) {
    return undefined;
  }

  if (!isPredicate(schema.required)) {
    // Static: only an `included` predicate makes this conditional; see isMandatory.
    return schema.required === false || !isPredicate(schema.included) ? undefined : { required: [key] };
  }

  const required = convertPredicate(schema.required, scope);
  if (!required.ok) {
    reportIssue(context, `"required" predicate can't be converted to JSON Schema: ${required.reason}.`);
    return undefined;
  }

  return { if: holdsByDefault(required.schema), then: { required: [key] } };
}

/**
 * A `conditional` rule applies the `then` rule of the first case whose predicate is `true`,
 * so the cases nest as `if` / `then` / `else`. A case whose predicate can't be converted ends
 * the chain there: the cases after it are left out, which accepts more than dynz, never less.
 */
function convertConditionalRule(
  key: string,
  schema: Schema,
  cases: Extract<NonNullable<Schema["rules"]>[number], { type: "conditional" }>["cases"],
  scope: PredicateScope,
  context: ConversionContext
): JsonSchema[] {
  if (schema.private === true) {
    reportIssue(context, `"conditional" rule on a private field can't be converted to JSON Schema.`);
    return [];
  }

  const converted: { when: JsonSchema; then: JsonSchema }[] = [];
  for (const [index, ruleCase] of cases.entries()) {
    const when = convertPredicate(ruleCase.when, scope);
    if (!when.ok) {
      const skipped = cases.length - index;
      reportIssue(
        context,
        `"conditional" rule case can't be converted to JSON Schema: ${when.reason}. ${skipped === 1 ? "It was" : `It and the ${skipped - 1} case(s) after it were`} left out.`
      );
      break;
    }

    const then: JsonSchema = {};
    applyRule(then, ruleCase.then, schema.type, context);
    converted.push({ when: when.schema.whenTrue, then });
  }

  const chain = converted.reduceRight<JsonSchema | undefined>(
    (otherwise, { when, then }) => ({
      if: when,
      ...(Object.keys(then).length > 0 ? { then: { properties: { [key]: then } } } : {}),
      ...(otherwise ? { else: otherwise } : {}),
    }),
    undefined
  );

  return chain && hasAssertion(chain) ? [chain] : [];
}

/** Whether an `if` chain constrains anything: one whose every branch is empty can be left out. */
function hasAssertion(schema: JsonSchema): boolean {
  return schema.then !== undefined || (schema.else !== undefined && hasAssertion(schema.else as JsonSchema));
}

/** Adds the field conditions of an object to its `allOf`. */
function applyConditions(jsonSchema: JsonSchema, conditions: JsonSchema[]): void {
  if (conditions.length > 0) {
    jsonSchema.allOf = [...(jsonSchema.allOf ?? []), ...conditions];
  }
}

function shouldOmitField(schema: Schema, context: ConversionContext): boolean {
  // A statically excluded field is not part of the document in either direction: dynz
  // errors on any value present for it, or strips it under `stripNotIncludedValues`.
  // Emitting it would describe a document the validator refuses.
  if (schema.included === false) {
    return true;
  }

  return context.mode === "input" && schema.type === SchemaType.EXPRESSION;
}

function applyPrivacyWrapper(schema: Schema, innerSchema: JsonSchema, context: ConversionContext): JsonSchema {
  if (schema.private !== true) {
    return innerSchema;
  }

  // The field being entirely absent is already handled a level up — by whichever
  // convertObjectFields() call wraps this whole node in withNullable() when the
  // field itself isn't mandatory — so both branches here can simply require
  // both keys under `strict`: when `state` is "plain", `value` is always present.
  const plain: JsonSchema = {
    type: "object",
    properties: { state: constNode("plain", context.strict), value: innerSchema },
    required: context.strict ? ["state", "value"] : ["state"],
  };
  const masked: JsonSchema = {
    type: "object",
    properties: { state: constNode("masked", context.strict), value: { type: "string" } },
    required: ["state", "value"],
  };

  if (context.strict) {
    plain.additionalProperties = false;
    masked.additionalProperties = false;
  }

  return { [context.unionKeyword]: [plain, masked] };
}

/**
 * Sets the field's static default on the node that represents the field. A
 * private field's node is the plain/masked wrapper, so its default is given in
 * the wrapper's wire form: `{ state: "plain", value }`.
 */
function applyDefault(schema: Schema, jsonSchema: JsonSchema): void {
  if (schema.default === undefined) {
    return;
  }

  const value = schema.default instanceof Date ? schema.default.toISOString() : schema.default;
  jsonSchema.default = schema.private === true ? { state: "plain", value } : value;
}

/**
 * Sets the meta annotation keys (`$id`, `title`, `description`, `deprecated`),
 * which describe the field, on the node that represents the field: for a
 * private field, the privacy wrapper.
 */
function applyMetaAnnotations(schema: Schema, jsonSchema: JsonSchema): void {
  const meta = schema.meta;
  if (!meta) {
    return;
  }

  const { id, title, description, deprecated } = meta;
  if (id !== undefined) {
    jsonSchema.$id = id;
  }
  if (title !== undefined) {
    jsonSchema.title = title;
  }
  if (description !== undefined) {
    jsonSchema.description = description;
  }
  if (deprecated !== undefined) {
    jsonSchema.deprecated = deprecated;
  }
}

/**
 * Copies every other meta key (`examples`, `format`, `contentEncoding`, ...) onto
 * the value schema. These describe or constrain the value itself, so for a private
 * field they stay inside the wrapper, where the value lives.
 */
function applyMetaPassThrough(schema: Schema, jsonSchema: JsonSchema): void {
  const meta = schema.meta;
  if (!meta) {
    return;
  }

  const { id: _id, title: _title, description: _description, deprecated: _deprecated, ...rest } = meta;
  Object.assign(jsonSchema, rest);
}

/**
 * Converts a dynz schema to a JSON Schema (2020-12) document. Rule values
 * and schema kinds without a JSON Schema equivalent are handled per
 * `context.errorMode`.
 */
export function convertSchema(schema: Schema, context: ConversionContext): JsonSchema {
  // The default and the meta annotations describe the field, so they go on the
  // outermost node: for a private field that is the privacy wrapper. Pass-through
  // meta keys describe the value and stay on the value schema. For a non-private
  // field both are the same node.
  const valueSchema = convertSchemaKind(schema, context);
  const fieldSchema = applyPrivacyWrapper(schema, valueSchema, context);
  applyDefault(schema, fieldSchema);
  applyMetaAnnotations(schema, fieldSchema);
  applyMetaPassThrough(schema, valueSchema);
  return fieldSchema;
}

function convertSchemaKind(schema: Schema, context: ConversionContext): JsonSchema {
  switch (schema.type) {
    case SchemaType.STRING: {
      const jsonSchema: JsonSchema = { type: "string" };
      applyRules(jsonSchema, schema.rules, schema.type, context);
      return jsonSchema;
    }

    case SchemaType.NUMBER: {
      const jsonSchema: JsonSchema = { type: "number" };
      applyRules(jsonSchema, schema.rules, schema.type, context);
      return jsonSchema;
    }

    case SchemaType.BOOLEAN: {
      const jsonSchema: JsonSchema = { type: "boolean" };
      applyRules(jsonSchema, schema.rules, schema.type, context);
      return jsonSchema;
    }

    case SchemaType.DATE: {
      // JSON Schema has no date type, so a date is a string. dynz accepts two RFC 3339
      // forms: a date-time with an offset and a full-date (midnight UTC), so both formats
      // are allowed. Always `anyOf`: these are two formats of one string, not a choice
      // between schemas, and some strict-mode consumers reject `oneOf`.
      // Under strict each branch carries the `type` instead of the node: Anthropic's
      // structured outputs reject `type` next to `anyOf` ("For 'anyOf', 'type' is not
      // supported"), and strict mode needs a `type` on every leaf.
      const jsonSchema: JsonSchema = context.strict
        ? {
            anyOf: [
              { type: "string", format: "date-time" },
              { type: "string", format: "date" },
            ],
          }
        : { type: "string", anyOf: [{ format: "date-time" }, { format: "date" }] };
      applyRules(jsonSchema, schema.rules, schema.type, context);
      return jsonSchema;
    }

    case SchemaType.LITERAL: {
      return constNode(schema.value, context.strict);
    }

    case SchemaType.ENUM: {
      const jsonSchema: JsonSchema = {};
      applyEnumValues(jsonSchema, Object.values(schema.enum));
      applyRules(jsonSchema, schema.rules, schema.type, context);
      return jsonSchema;
    }

    case SchemaType.OPTIONS: {
      const jsonSchema: JsonSchema = {};
      applyEnumValues(jsonSchema, collectOptionValues(schema.options, context));
      applyRules(jsonSchema, schema.rules, schema.type, context);
      return jsonSchema;
    }

    case SchemaType.FILE: {
      // JSON Schema has no native file type, so a file is a base64-encoded string; a static
      // "mime_type" rule adds contentMediaType. This describes how a file travels inside a
      // JSON document. Multipart uploads (OpenAPI `format: binary`) are a separate concern.
      const jsonSchema: JsonSchema = { type: "string", contentEncoding: "base64" };
      applyRules(jsonSchema, schema.rules, schema.type, context);
      return jsonSchema;
    }

    case SchemaType.EXPRESSION: {
      // Expression values are computed at runtime; their type can't be known ahead of time.
      // As an object/discriminated-union field, this is only reached in "output" mode —
      // in "input" mode such fields are omitted entirely by shouldOmitField().
      return {};
    }

    case SchemaType.ARRAY: {
      const jsonSchema: JsonSchema = {
        type: "array",
        items: convertSchema(schema.schema, {
          ...context,
          path: `${context.path}.[]`,
          conditionsOnParent: false,
          ancestorsRequired:
            context.ancestorsRequired !== false &&
            (schema.schema.required === undefined || schema.schema.required === true),
          underPrivate: context.underPrivate === true || schema.schema.private === true,
        }),
      };
      applyRules(jsonSchema, schema.rules, schema.type, context);
      return jsonSchema;
    }

    case SchemaType.OBJECT: {
      const { properties, required, conditions } = convertObjectFields(schema.fields, context);

      const jsonSchema: JsonSchema = { type: "object", properties };
      if (required.length > 0) {
        jsonSchema.required = required;
      }
      if (context.strict) {
        jsonSchema.additionalProperties = false;
      }
      applyRules(jsonSchema, schema.rules, schema.type, context);
      applyConditions(jsonSchema, conditions);
      return jsonSchema;
    }

    case SchemaType.DISCRIMINATED_UNION: {
      const members = schema.schemas.map((member) => {
        const memberFields: Record<string, Schema> = {};
        for (const [key, value] of Object.entries(member)) {
          if (key !== schema.key && isSchema(value)) {
            memberFields[key] = value;
          }
        }

        const { properties, required, conditions } = convertObjectFields(memberFields, context);
        properties[schema.key] = constNode(member[schema.key] as string | number | boolean, context.strict);
        required.unshift(schema.key);

        const jsonSchema: JsonSchema = { type: "object", properties, required };
        if (context.strict) {
          jsonSchema.additionalProperties = false;
        }
        applyConditions(jsonSchema, conditions);
        return jsonSchema;
      });

      return { [context.unionKeyword]: members };
    }

    default: {
      reportIssue(context, `Unknown schema type cannot be converted to JSON Schema.`);
      return {};
    }
  }
}
