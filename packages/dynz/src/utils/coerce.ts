import { type Schema, SchemaType } from "../types";
import { isBoolean, isIterable, isNumber, isString } from "../validate/validate-type";
import { parseDateTime } from "./parse-date-time";

/**
 * Function that tries to cast a value to the correct chema type:
 * e.g.:
 * "12" -> 12
 * or
 * true -> "true", 12 -> "12"
 */
export function coerceSchema<T extends Schema>(schema: T, value: unknown): unknown {
  // An RFC 3339 string is how a date travels as JSON, so a date field reads it without `coerce`.
  if (schema.type === SchemaType.DATE && isString(value)) {
    return parseDateTime(value) ?? value;
  }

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
        return parseDateTime(value) ?? value;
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
``;
