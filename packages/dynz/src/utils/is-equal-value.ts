import { SchemaType } from "../types";
import { isDate } from "../validate/validate-type";
import { coerce } from "./coerce";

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
