const isValidDate = (value: unknown): value is Date => value instanceof Date && !Number.isNaN(value.getTime());

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;

/**
 * Replaces every valid `Date` in a value, also inside arrays and plain objects, by its RFC 3339
 * string (`toISOString()`): the form it has after JSON serialization. Builders store schema values
 * this way so a schema is the same before and after `serialize()`; the evaluator reads the strings
 * back as dates where a date is expected.
 *
 * The return type is the input type: a stored `Date` is typed as a `Date`, as it is read.
 */
export function toWireDates<T>(value: T): T {
  if (isValidDate(value)) {
    return value.toISOString() as T;
  }
  if (Array.isArray(value)) {
    return value.map(toWireDates) as T;
  }
  if (isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, toWireDates(item)])) as T;
  }
  return value;
}
