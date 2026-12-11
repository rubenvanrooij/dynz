import type { ValueType } from "../types";
import { serializeDates } from "../utils/serialize-dates";
import type { Static } from "./types";

/**
 * Wraps a constant value for use in rules, predicates and transformers.
 *
 * A `Date` is stored as its RFC 3339 string (`toISOString()`), the form it has after JSON
 * serialization, so a schema behaves the same before and after `serialize()`. It is read back as a
 * `Date` wherever a date is expected. An invalid `Date` is stored as it is.
 *
 * @category Helper
 */
export function v<T extends ValueType>(value: T): Static<T> {
  return {
    type: "st",
    value: serializeDates(value),
  };
}

export const val = v;
export const st = v;
