import { isPrivateValue } from "../private/is-private";
import { type Schema, SchemaType } from "../types";
import { isDate, isString } from "../validate/validate-type";
import { coerce } from "./coerce";
import { parseDateTime } from "./parse-date-time";

/**
 * Value equality used by `eq`/`neq`, `in`/`nin` and the `equals`/`not_equals`/`includes`/`not_includes` rules:
 * when either side is a Date both sides are compared by instant (the other
 * side may be an ISO string, e.g. a static date after `serialize()`),
 * everything else is compared by identity.
 */
export function isEqualValue(left: unknown, right: unknown): boolean {
  if (isDate(left) || isDate(right)) {
    const l = coerce(SchemaType.DATE, left);
    const r = coerce(SchemaType.DATE, right);
    return isDate(l) && isDate(r) && l.getTime() === r.getTime();
  }

  return left === right;
}

function isObjectValue(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!isObjectValue(value) || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isDateMatchingIsoText(date: unknown, other: unknown): boolean {
  return (
    date instanceof Date && !Number.isNaN(date.getTime()) && typeof other === "string" && other === date.toISOString()
  );
}

function definedKeys(value: Record<string, unknown>): string[] {
  return Object.keys(value).filter((key) => value[key] !== undefined);
}

/**
 * Structural equality, used to decide whether a value that is not mutable has changed:
 * - arrays are equal when they have equal elements in the same order (holes count as `undefined`);
 * - plain objects are equal when they have the same members with equal values, in any order
 *   (members whose value is `undefined` are ignored, as in JSON);
 * - two `Date` objects are equal when they denote the same instant (two invalid dates are equal);
 *   a date and a non-date are equal only when the other side is the date's exact `toISOString()` text;
 * - other objects (class instances such as `URL`) are compared by their JSON text, as before;
 * - primitives are compared by identity, with `NaN` equal to `NaN`.
 */
export function isDeepEqualValue(left: unknown, right: unknown): boolean {
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      Array.from({ length: left.length }, (_, index) => index).every((index) =>
        isDeepEqualValue(left[index], right[index])
      )
    );
  }

  if (left instanceof Date && right instanceof Date) {
    // Not `===`: an invalid date's time is `NaN`, and two invalid dates should count as unchanged.
    return Object.is(left.getTime(), right.getTime());
  }

  if (left instanceof Date || right instanceof Date) {
    return isDateMatchingIsoText(left, right) || isDateMatchingIsoText(right, left);
  }

  if (isPlainObject(left) && isPlainObject(right)) {
    const leftKeys = definedKeys(left);
    const rightKeys = definedKeys(right);

    return (
      leftKeys.length === rightKeys.length &&
      leftKeys.every((key) => Object.hasOwn(right, key) && isDeepEqualValue(left[key], right[key]))
    );
  }

  if (isObjectValue(left) || isObjectValue(right)) {
    return JSON.stringify(left) === JSON.stringify(right);
  }

  return left === right || (Number.isNaN(left) && Number.isNaN(right));
}

/** A `Date`, or an RFC 3339 string read as one; anything else is not a date. */
function asDate(value: unknown): Date | undefined {
  if (value instanceof Date) {
    return value;
  }
  return isString(value) ? parseDateTime(value) : undefined;
}

/** Plain objects with the same defined keys, whose members are equal by `isMemberEqual`. */
function isObjectEqual(
  left: Record<string, unknown>,
  right: Record<string, unknown>,
  isMemberEqual: (key: string) => boolean
): boolean {
  const leftKeys = definedKeys(left);
  return (
    leftKeys.length === definedKeys(right).length &&
    leftKeys.every((key) => Object.hasOwn(right, key) && isMemberEqual(key))
  );
}

/**
 * Equality of two values of `schema`, used to decide whether a value that is not mutable has changed.
 *
 * Like {@link isDeepEqualValue}, but it follows the schema, so it knows which values are dates. A date
 * is stored as an RFC 3339 string and read back as a `Date` where a date is expected, and one instant
 * has many spellings: `2024-03-01`, `2024-03-01T00:00:00Z`, `2024-03-01T01:00:00+01:00` or a `Date`.
 * - values of a `date` schema are equal when they denote the same instant;
 * - objects, arrays and discriminated unions are compared member by member with their child schemas;
 * - plain private values are compared by their `value` with the field's schema;
 * - anything else, or a value the schema doesn't describe, is compared with {@link isDeepEqualValue}.
 */
export function isSchemaValueEqual(schema: Schema, left: unknown, right: unknown): boolean {
  if (schema.private && isPrivateValue(left) && isPrivateValue(right)) {
    return left.state === "plain" && right.state === "plain"
      ? isSchemaValueEqual({ ...schema, private: false }, left.value, right.value)
      : isDeepEqualValue(left, right);
  }

  if (schema.type === SchemaType.DATE) {
    const leftDate = asDate(left);
    const rightDate = asDate(right);
    return leftDate && rightDate ? Object.is(leftDate.getTime(), rightDate.getTime()) : isDeepEqualValue(left, right);
  }

  if (schema.type === SchemaType.ARRAY && Array.isArray(left) && Array.isArray(right)) {
    return (
      left.length === right.length &&
      Array.from({ length: left.length }, (_, index) => index).every((index) =>
        isSchemaValueEqual(schema.schema, left[index], right[index])
      )
    );
  }

  if (schema.type === SchemaType.OBJECT && isPlainObject(left) && isPlainObject(right)) {
    return isObjectEqual(left, right, (key) => {
      const childSchema = schema.fields[key];
      return childSchema
        ? isSchemaValueEqual(childSchema, left[key], right[key])
        : isDeepEqualValue(left[key], right[key]);
    });
  }

  if (schema.type === SchemaType.DISCRIMINATED_UNION && isPlainObject(left) && isPlainObject(right)) {
    const member = schema.schemas.find((m) => m[schema.key] === left[schema.key]);
    if (left[schema.key] === right[schema.key] && member) {
      return isObjectEqual(left, right, (key) => {
        const childSchema = member[key];
        return typeof childSchema === "object"
          ? isSchemaValueEqual(childSchema, left[key], right[key])
          : isDeepEqualValue(left[key], right[key]);
      });
    }
  }

  return isDeepEqualValue(left, right);
}
