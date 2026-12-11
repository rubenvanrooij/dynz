import {
  equalsFunction,
  greaterThanFunction,
  greaterThanOrEqualFunction,
  isInFunction,
  isNotInFunction,
  lowerThanFunction,
  lowerThanOrEqualFunction,
  matchesFunction,
  notEqualsFunction,
  type ParamaterValue,
  type Predicate,
  parseIRegexp,
  type Schema,
  SchemaType,
  type ValueType,
} from "dynz";
import { resolveStatic } from "./resolve-static";
import type { JsonSchema } from "./types";

/**
 * A predicate in JSON Schema form. dynz predicates have three outcomes: `true`, `false`, or no
 * result (`undefined`, for example `gt` on an empty field). `whenTrue` matches the objects for
 * which the predicate is `true`, `whenFalse` those for which it is `false`; objects matching
 * neither give no result. `alwaysDefined` says the third outcome can't happen.
 */
export type PredicateSchema = {
  whenTrue: JsonSchema;
  whenFalse: JsonSchema;
  alwaysDefined: boolean;
};

export type PredicateConversion = { ok: true; schema: PredicateSchema } | { ok: false; reason: string };

/**
 * The object a predicate is evaluated on: the fields of the object that holds the field the
 * predicate belongs to, and that object's path. Only references to these fields (siblings) can
 * be converted, because the `if` is emitted on this object.
 */
export type PredicateScope = {
  fields: Record<string, Schema>;
  objectPath: string;
};

type Comparison = "eq" | "neq" | "in" | "nin" | "gt" | "gte" | "lt" | "lte" | "matches";

/** dynz's own predicate functions, to evaluate a comparison on a default or a missing value. */
const EVALUATE: Record<Comparison, (left: ValueType | undefined, right: ValueType | undefined) => boolean | undefined> =
  {
    eq: equalsFunction,
    neq: notEqualsFunction,
    in: isInFunction,
    nin: isNotInFunction,
    gt: greaterThanFunction,
    gte: greaterThanOrEqualFunction,
    lt: lowerThanFunction,
    lte: lowerThanOrEqualFunction,
    matches: matchesFunction,
  };

/** The comparison with its operands swapped: `gt(5, ref("a"))` is `lt(ref("a"), 5)`. */
const SWAPPED: Partial<Record<Comparison, Comparison>> = {
  eq: "eq",
  neq: "neq",
  gt: "lt",
  gte: "lte",
  lt: "gt",
  lte: "gte",
};

/** Field types whose values are plain JSON strings, numbers or booleans. */
const PRIMITIVE_FIELD_TYPES: SchemaType[] = [
  SchemaType.STRING,
  SchemaType.NUMBER,
  SchemaType.BOOLEAN,
  SchemaType.ENUM,
  SchemaType.OPTIONS,
  SchemaType.LITERAL,
];

type Primitive = string | number | boolean;

function isPrimitive(value: unknown): value is Primitive {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

function fail(reason: string): PredicateConversion {
  return { ok: false, reason };
}

/** `{ not: X }` negated is `X`, so negating twice doesn't nest. */
function negate(schema: JsonSchema): JsonSchema {
  const keys = Object.keys(schema);
  return keys.length === 1 && keys[0] === "not" && schema.not !== undefined ? schema.not : { not: schema };
}

function isReference(value: ParamaterValue): value is ParamaterValue & { type: "_dref"; path: string } {
  return typeof value === "object" && value !== null && value.type === "_dref";
}

/**
 * The key of the sibling a reference points to, or `undefined` when it points anywhere else.
 * A relative reference is resolved against the siblings; an absolute one must name a field of
 * the same object, which is only known outside arrays.
 */
function siblingKey(path: string, scope: PredicateScope): string | undefined {
  const isPlainKey = (key: string) => key.length > 0 && !/[.[\]$]/.test(key);

  if (!path.startsWith("$")) {
    return isPlainKey(path) ? path : undefined;
  }

  const prefix = `${scope.objectPath}.`;
  if (scope.objectPath.includes("[]") || !path.startsWith(prefix)) {
    return undefined;
  }

  const key = path.slice(prefix.length);
  return isPlainKey(key) ? key : undefined;
}

/**
 * Resolves the field a reference points to, or explains why a condition on it can't be
 * expressed in JSON Schema.
 */
function referencedField(path: string, scope: PredicateScope): { key: string; field: Schema } | { reason: string } {
  const key = siblingKey(path, scope);
  if (key === undefined) {
    return { reason: `it references "${path}", which is not a field of the same object` };
  }

  const field = scope.fields[key];
  if (field === undefined) {
    return { reason: `it references "${path}", which is not a field of this object` };
  }
  if (field.included === false) {
    return { reason: `it references "${key}", which is never included` };
  }
  if (field.private === true) {
    return { reason: `it references the private field "${key}"` };
  }
  if (!PRIMITIVE_FIELD_TYPES.includes(field.type)) {
    return { reason: `it references "${key}", a ${field.type} field` };
  }
  // A missing field reads as its default, unless it isn't included: then it has no value at all.
  if ("default" in field && field.default !== undefined && field.included !== undefined && field.included !== true) {
    return { reason: `it references "${key}", which has a default and is only included under a condition` };
  }

  return { key, field };
}

/**
 * The schema a present value must match for the comparison to be `true`, or the reason there is
 * none. A present value always gives `true` or `false` here: every comparison only lacks a
 * result for a missing value.
 */
function presentValueSchema(comparison: Comparison, field: Schema, value: unknown): JsonSchema | string {
  switch (comparison) {
    case "eq":
    case "neq": {
      if (!isPrimitive(value)) {
        return `"${comparison}" compares with a value that is not a string, number or boolean`;
      }
      return comparison === "eq" ? { const: value } : { not: { const: value } };
    }
    case "in":
    case "nin": {
      if (!Array.isArray(value) || !value.every(isPrimitive)) {
        return `"${comparison}" needs a static list of strings, numbers or booleans`;
      }
      return comparison === "in" ? { enum: value } : { not: { enum: value } };
    }
    case "gt":
    case "gte":
    case "lt":
    case "lte": {
      // dynz compares numbers, dates and number-like strings; JSON Schema's bounds only apply to
      // numbers, so only a number field compared with a number has the same meaning.
      if (field.type !== SchemaType.NUMBER || typeof value !== "number") {
        return `"${comparison}" can only be converted between a number field and a number`;
      }
      const keyword = { gt: "exclusiveMinimum", gte: "minimum", lt: "exclusiveMaximum", lte: "maximum" }[comparison];
      return { [keyword]: value };
    }
    case "matches": {
      if (field.type !== SchemaType.STRING || typeof value !== "string") {
        return `"matches" can only be converted on a string field with a static pattern`;
      }
      const pattern = parseIRegexp(value);
      if (!pattern.valid) {
        return `"matches" pattern "${value}" is not valid I-Regexp: ${pattern.error}`;
      }
      return { pattern: pattern.ecmaScript };
    }
  }
}

/**
 * Converts a comparison between a sibling field and a static value. dynz reads a missing field
 * as its default, so the result for a missing field is computed here, with dynz's own function.
 */
function convertComparison(
  comparison: Comparison,
  left: ParamaterValue,
  right: ParamaterValue,
  scope: PredicateScope
): PredicateConversion {
  const swapped = SWAPPED[comparison];
  const [normalized, reference, operand] =
    isReference(left) || swapped === undefined ? [comparison, left, right] : ([swapped, right, left] as const);

  if (!isReference(reference)) {
    return fail(`"${comparison}" does not compare a field (a reference) with a static value`);
  }

  const target = referencedField(reference.path, scope);
  if ("reason" in target) {
    return fail(target.reason);
  }

  const value = resolveStatic(operand);
  if (!value.ok) {
    return fail(`"${comparison}" compares with a value that is not static`);
  }

  const present = presentValueSchema(normalized, target.field, value.value);
  if (typeof present === "string") {
    return fail(present);
  }

  const { key, field } = target;
  const fieldDefault = "default" in field ? (field.default as ValueType | undefined) : undefined;
  const whenMissing = EVALUATE[normalized](fieldDefault, value.value as ValueType);

  const presentMatching = (schema: JsonSchema): JsonSchema => ({ properties: { [key]: schema }, required: [key] });
  const missing: JsonSchema = { not: { required: [key] } };
  const orMissing = (schema: JsonSchema, include: boolean): JsonSchema =>
    include ? { anyOf: [schema, missing] } : schema;

  return {
    ok: true,
    schema: {
      whenTrue: orMissing(presentMatching(present), whenMissing === true),
      whenFalse: orMissing(presentMatching(negate(present)), whenMissing === false),
      alwaysDefined: whenMissing !== undefined,
    },
  };
}

/**
 * `and` and `or` are always `true` or `false`: a part without a result counts as `false`.
 */
function convertCombination(type: "and" | "or", predicates: Predicate[], scope: PredicateScope): PredicateConversion {
  const parts: PredicateSchema[] = [];
  for (const predicate of predicates) {
    const part = convertPredicate(predicate, scope);
    if (!part.ok) {
      return part;
    }
    parts.push(part.schema);
  }

  const matching = parts.map((part) => part.whenTrue);
  const whenTrue: JsonSchema =
    matching.length === 1 ? (matching[0] as JsonSchema) : type === "and" ? { allOf: matching } : { anyOf: matching };

  return { ok: true, schema: { whenTrue, whenFalse: negate(whenTrue), alwaysDefined: true } };
}

/**
 * Converts a predicate over sibling fields to JSON Schema. Supports `and`, `or`, `eq`, `neq`,
 * `in`, `nin`, `gt`, `gte`, `lt`, `lte` and `matches` between a sibling field and a static value.
 */
export function convertPredicate(predicate: Predicate, scope: PredicateScope): PredicateConversion {
  switch (predicate.type) {
    case "and":
    case "or":
      return convertCombination(predicate.type, predicate.predicates, scope);
    case "eq":
    case "neq":
    case "in":
    case "nin":
    case "gt":
    case "gte":
    case "lt":
    case "lte":
    case "matches":
      return convertComparison(predicate.type, predicate.left, predicate.right, scope);
    default:
      return fail(`"${predicate.type}" has no JSON Schema equivalent`);
  }
}

/**
 * The objects for which a `required` or `included` predicate holds. dynz treats a predicate
 * without a result as `true` there (the property's default).
 */
export function holdsByDefault(schema: PredicateSchema): JsonSchema {
  return schema.alwaysDefined ? schema.whenTrue : negate(schema.whenFalse);
}
