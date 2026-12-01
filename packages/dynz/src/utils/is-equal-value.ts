import { SchemaType } from "../types";
import { isDate } from "../validate/validate-type";
import { coerce } from "./coerce";

/**
 * Value equality used by `eq`/`neq` and the `equals`/`not_equals` rules:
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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) && !isDate(value);
}

function definedKeys(value: Record<string, unknown>): string[] {
  return Object.keys(value).filter((key) => value[key] !== undefined);
}

/**
 * Structural equality, used to decide whether a value that is not mutable has changed:
 * - objects are equal when they have the same members with equal values, in any order
 *   (members whose value is `undefined` are ignored, as in JSON);
 * - arrays are equal when they have equal elements in the same order;
 * - everything else falls back to {@link isEqualValue} (dates by instant, primitives by identity),
 *   with `NaN` equal to `NaN`.
 */
export function isDeepEqualValue(left: unknown, right: unknown): boolean {
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((item, index) => isDeepEqualValue(item, right[index]))
    );
  }

  if (isPlainObject(left) || isPlainObject(right)) {
    if (!isPlainObject(left) || !isPlainObject(right)) {
      return false;
    }

    const leftKeys = definedKeys(left);
    const rightKeys = definedKeys(right);

    return (
      leftKeys.length === rightKeys.length &&
      leftKeys.every((key) => Object.hasOwn(right, key) && isDeepEqualValue(left[key], right[key]))
    );
  }

  return isEqualValue(left, right) || (Number.isNaN(left) && Number.isNaN(right));
}
