import { type Schema, SchemaType } from "../types";
import { isBoolean, isIterable, isNumber, isString } from "../validate/validate-type";

/**
 * Function that tries to cast a value to the correct chema type:
 * e.g.:
 * "12" -> 12
 * or
 * true -> "true", 12 -> "12"
 */
export function coerceSchema<T extends Schema>(schema: T, value: unknown): unknown {
  // Only 'coerce' when requestd
  if (!("coerce" in schema && schema.coerce === true)) {
    return value;
  }

  return coerce(schema.type, value);
}

export function coerce<T extends SchemaType>(type: T, value: unknown): unknown {
  if (value === undefined || value === null) {
    return value;
  }

  switch (type) {
    case SchemaType.DATE: {
      if (isNumber(value)) {
        return new Date(value);
      }
      if (isString(value)) {
        return parseDateString(value) ?? value;
      }
      return value;
    }
    case SchemaType.NUMBER: {
      return coerceNumber(value);
    }
    case SchemaType.BOOLEAN:
      if (isBoolean(value)) {
        return value;
      }

      if (value === "true") {
        return true;
      }

      if (value === "false") {
        return false;
      }

      return new Boolean(value).valueOf();
    case SchemaType.STRING: {
      if (isNumber(value) || isBoolean(value)) {
        return String(value).valueOf();
      }
      return value;
    }
    case SchemaType.ARRAY: {
      if (isIterable(value) || isString(value)) {
        return Array.from(value);
      }

      return value;
    }
    default:
      return value;
  }
}

export function coerceNumber(value: unknown): number {
  if (!isNumber(value)) {
    return Number(value).valueOf();
  }

  return value;
}

/**
 * Date strings `coerce` accepts: an ISO 8601 / RFC 3339 calendar date, optionally followed by a time
 * and an offset. `T`, `t` or a space separates date and time. Without an offset, the time is local
 * (as `new Date()` reads it); a date without a time is midnight UTC.
 */
const DATE_STRING =
  /^(\d{4})-(\d{2})-(\d{2})(?:[Tt ](\d{2}):(\d{2})(?::(\d{2})(\.\d+)?)?([Zz]|[+-](\d{2}):(\d{2}))?)?$/;

const isLeapYear = (year: number): boolean => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const daysInMonth = (year: number, month: number): number =>
  month === 2 ? (isLeapYear(year) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31;

const inRange = (value: string | undefined, min: number, max: number): boolean =>
  value === undefined || (Number(value) >= min && Number(value) <= max);

/**
 * Parses a date string strictly. Returns `undefined` for a string that isn't in the accepted format
 * or that names a day or time that doesn't exist (`2023-02-31`, `25:00`),
 * instead of letting `new Date()` roll it over to another day.
 */
function parseDateString(value: string): Date | undefined {
  const match = DATE_STRING.exec(value);
  if (!match) {
    return undefined;
  }

  const [, year, month, day, hours, minutes, seconds, fraction, offset, offsetHours, offsetMinutes] = match;
  const valid =
    inRange(month, 1, 12) &&
    inRange(day, 1, daysInMonth(Number(year), Number(month))) &&
    inRange(hours, 0, 23) &&
    inRange(minutes, 0, 59) &&
    inRange(seconds, 0, 59) &&
    inRange(offsetHours, 0, 23) &&
    inRange(offsetMinutes, 0, 59);
  if (!valid) {
    return undefined;
  }

  const time =
    hours === undefined ? "" : `T${hours}:${minutes}${seconds === undefined ? "" : `:${seconds}`}${fraction ?? ""}`;
  const date = new Date(`${year}-${month}-${day}${time}${offset?.toUpperCase() ?? ""}`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}
