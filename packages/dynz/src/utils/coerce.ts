import { type Schema, SchemaType } from "../types";
import { isBoolean, isNumber, isString } from "../validate/validate-type";
import { parseDateTime } from "./parse-date-time";

/**
 * Applies `coerce` when the schema has `coerce: true`; otherwise returns the value unchanged.
 */
export function coerceSchema<T extends Schema>(schema: T, value: unknown): unknown {
  // An RFC 3339 string is how a date travels as JSON, so a date field reads it without `coerce`.
  if (schema.type === SchemaType.DATE && isString(value)) {
    return parseDateTime(value) ?? value;
  }

  if (!("coerce" in schema && schema.coerce === true)) {
    return value;
  }

  return coerce(schema.type, value);
}

/**
 * Whitespace-only input, where whitespace is as defined by JSON (RFC 8259): space, tab,
 * line feed and carriage return. Only these are trimmed, so every runtime trims the same characters.
 */
const JSON_WHITESPACE_ONLY = /^[ \t\n\r]*$/;

/**
 * The JSON number grammar (RFC 8259 §6), surrounded by optional JSON whitespace: no leading `+`,
 * no leading zeros, no `.5` or `5.`, no hex/binary/octal, no `Infinity` or `NaN`.
 * Group 1 is the number without the whitespace.
 */
const JSON_NUMBER = /^[ \t\n\r]*(-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)[ \t\n\r]*$/;

/**
 * Converts a value to the given schema type, following a short, explicit table:
 *
 * | Target    | Converts                                               | Into                            |
 * | --------- | ------------------------------------------------------ | ------------------------------- |
 * | `number`  | a string matching the JSON number grammar, trimmed     | that number                     |
 * | `number`  | an empty or whitespace-only string                     | no value (`undefined`)          |
 * | `boolean` | exactly `"true"` / `"false"`                           | `true` / `false`                |
 * | `boolean` | an empty string                                        | no value (`undefined`)          |
 * | `string`  | a number                                               | its shortest round-trip form    |
 * | `string`  | a boolean                                              | `"true"` / `"false"`            |
 * | `array`   | a string                                               | its characters (code points)    |
 *
 * `null` and `undefined` are never coerced. Anything else is returned unchanged, so it
 * fails the type check that follows. Dates are handled separately: an RFC 3339 string is parsed
 * with or without `coerce`, and `coerce` also turns a number into a date (epoch milliseconds).
 */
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
    case SchemaType.NUMBER:
      return isString(value) ? coerceNumberString(value) : value;
    case SchemaType.BOOLEAN:
      return isString(value) ? coerceBooleanString(value) : value;
    case SchemaType.STRING:
      return isNumber(value) || isBoolean(value) ? String(value) : value;
    case SchemaType.ARRAY:
      return isString(value) ? Array.from(value) : value;
    default:
      return value;
  }
}

function coerceNumberString(value: string): unknown {
  if (JSON_WHITESPACE_ONLY.test(value)) {
    return undefined;
  }

  const match = JSON_NUMBER.exec(value);
  return match ? Number(match[1]) : value;
}

function coerceBooleanString(value: string): unknown {
  switch (value) {
    case "true":
      return true;
    case "false":
      return false;
    case "":
      return undefined;
    default:
      return value;
  }
}

/**
 * Reads a function argument as a number, with the same table as `coerce` to `number`: a number
 * stays a number and a string in JSON number syntax (trimmed) becomes that number. Anything else
 * (arrays, booleans, objects, blank or other strings, `NaN`, infinities) is not a number and gives
 * `undefined`, so the function that reads it has no value, like it has for a missing reference.
 */
export function coerceNumber(value: unknown): number | undefined {
  if (isNumber(value)) {
    return value;
  }

  if (!isString(value)) {
    return undefined;
  }

  const coerced = coerceNumberString(value);
  return isNumber(coerced) ? coerced : undefined;
}

/**
 * Reads every function argument with {@link coerceNumber}. Gives `undefined` as soon as one of
 * them is not a number, so a calculation over the arguments has no value.
 */
export function coerceNumbers(values: readonly unknown[]): number[] | undefined {
  const numbers = values.map(coerceNumber);
  return numbers.every(isNumber) ? numbers : undefined;
}
