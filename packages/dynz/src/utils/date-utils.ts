import { utc } from "@date-fns/utc";
import type { ValueType } from "../types";
import { isDate, isNumber, isString } from "../validate/validate-type";
import { parseDateTime } from "./parse-date-time";

/**
 * Calendar unit used by the date functions ({@link dateAdd}, {@link dateDiff},
 * {@link startOf}, {@link endOf}, {@link sameCalendar}).
 *
 * @category Helper
 */
export type DateUnit = "day" | "month" | "year";

/**
 * date-fns options that make all calendar math run in UTC, so results don't
 * depend on the time zone of the machine (server vs browser) that validates.
 */
export const UTC = { in: utc } as const;

/**
 * Converts a resolved value into a valid Date. Accepts Dates, RFC 3339 strings
 * (see {@link parseDateTime}) and epoch milliseconds.
 */
export function toDate(value: unknown): Date | undefined {
  if (isDate(value)) {
    return value;
  }
  if (isString(value)) {
    return parseDateTime(value);
  }
  if (isNumber(value)) {
    const date = new Date(value);
    return isDate(date) ? date : undefined;
  }
  return undefined;
}

/**
 * The number `gt`, `gte`, `lt` and `lte` compare: the instant in epoch milliseconds for a Date or an
 * RFC 3339 string, so dates still compare after a JSON round-trip turned them into strings; `Number(value)`
 * for anything else.
 */
export function toComparable(value: ValueType): number {
  if (isDate(value)) {
    return value.getTime();
  }
  const date = isString(value) ? parseDateTime(value) : undefined;
  return date ? date.getTime() : Number(value);
}

/** date-fns returns a UTCDate subclass when using {@link UTC}; normalize back to a plain Date instant. */
export function toPlainDate(date: Date): Date {
  return new Date(date.getTime());
}
