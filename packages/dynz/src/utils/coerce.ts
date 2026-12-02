import { type Schema, SchemaType } from "../types";
import { isBoolean, isNumber, isString } from "../validate/validate-type";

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

/**
 * Whitespace as defined by JSON (RFC 8259): space, tab, line feed and carriage return.
 * Used to trim input before number coercion, so every runtime trims the same characters.
 */
const JSON_WHITESPACE = /^[ \t\n\r]+|[ \t\n\r]+$/g;

/**
 * The JSON number grammar (RFC 8259 §6): no leading `+`, no leading zeros, no `.5` or `5.`,
 * no hex/binary/octal, no `Infinity` or `NaN`.
 */
const JSON_NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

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
 * fails the type check that follows. Dates still convert strings and numbers with `new Date`.
 */
export function coerce<T extends SchemaType>(type: T, value: unknown): unknown {
  if (value === undefined || value === null) {
    return value;
  }

  switch (type) {
    case SchemaType.DATE: {
      if (isNumber(value) || isString(value)) {
        return new Date(value);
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
  const trimmed = value.replace(JSON_WHITESPACE, "");

  if (trimmed === "") {
    return undefined;
  }

  return JSON_NUMBER.test(trimmed) ? Number(trimmed) : value;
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

export function coerceNumber(value: unknown): number {
  if (!isNumber(value)) {
    return Number(value).valueOf();
  }

  return value;
}
``;
