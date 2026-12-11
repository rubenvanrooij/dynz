import type { Serialized } from "../types";

const isValidDate = (value: unknown): value is Date => value instanceof Date && !Number.isNaN(value.getTime());

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;

/**
 * dynz schemas are data: they are built in one place and often evaluated in another, after
 * `JSON.stringify` and `JSON.parse` (backend to frontend, a database, another runtime).
 * A schema must behave the same on both sides of that trip. So builders store every value
 * in the form it has after serialization, and the evaluator only ever sees that one form.
 *
 * Dates are the schema values that JSON changes: `JSON.stringify` turns a `Date` into its
 * RFC 3339 string (`toISOString()`). This function does that conversion when the schema is
 * built, for every valid `Date` in a value, also inside arrays and plain objects. Without it,
 * a `Date` kept in a schema would work in-process but act differently in every function that
 * doesn't expect a date (`in`, `lookup`, `size`, `matches`, resource keys, custom rules...).
 * Where a date is expected, the evaluator reads the string back as a `Date`.
 *
 * An invalid `Date` is left as it is.
 */
export function serializeDates<T>(value: T): Serialized<T> {
  if (isValidDate(value)) {
    return value.toISOString() as Serialized<T>;
  }
  if (Array.isArray(value)) {
    return value.map(serializeDates) as Serialized<T>;
  }
  if (isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serializeDates(item)])) as Serialized<T>;
  }
  return value as Serialized<T>;
}
