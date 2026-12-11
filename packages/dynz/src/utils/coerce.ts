import { type Schema, SchemaType } from "../types";
import { isBoolean, isNumber, isString } from "../validate/validate-type";
import { parseDateTime } from "./parse-date-time";
import { isBlank, trimAsciiWhitespace } from "./trim";
import { withDefault } from "./with-default";

export type CoerceSchemaOptions = {
  /**
   * Treat a blank string as no value on string fields that don't set `blankAsAbsent` themselves.
   * See `ValidateOptions.blankAsAbsent`.
   */
  blankAsAbsent?: boolean | undefined;
};

/**
 * Normalizes input for a schema before it is validated:
 *
 * 1. `coerce` when the schema has `coerce: true` (see {@link coerce});
 * 2. for a string schema, `trim: true` strips surrounding whitespace (see {@link trimAsciiWhitespace});
 * 3. for a string schema, `blankAsAbsent: true` turns an empty or whitespace-only string into
 *    no value (`undefined`), so the field's `default` and `required` apply.
 *
 * Other values are returned unchanged.
 */
export function coerceSchema<T extends Schema>(schema: T, value: unknown, options: CoerceSchemaOptions = {}): unknown {
  // An RFC 3339 string is how a date travels as JSON, so a date field reads it without `coerce`.
  if (schema.type === SchemaType.DATE && isString(value)) {
    return parseDateTime(value) ?? value;
  }

  const coerced = "coerce" in schema && schema.coerce === true ? coerce(schema.type, value) : value;

  if (schema.type !== SchemaType.STRING || !isString(coerced)) {
    return coerced;
  }

  const trimmed = schema.trim === true ? trimAsciiWhitespace(coerced) : coerced;
  const blankAsAbsent = schema.blankAsAbsent ?? options.blankAsAbsent ?? false;

  return blankAsAbsent && isBlank(trimmed) ? undefined : trimmed;
}

/**
 * The value a field holds once its input is normalized: the schema `default` for a missing value,
 * then {@link coerceSchema}. When that leaves no value (`""` on a coerced number, a blank string
 * with `blankAsAbsent`), the default is applied again and normalized the same way, so a blank
 * default counts as no value too.
 */
export function normalizeValue<T extends Schema>(
  schema: T,
  value: unknown,
  options: CoerceSchemaOptions = {}
): unknown {
  const normalized = coerceSchema(schema, withDefault(schema, value), options);

  return normalized === undefined || normalized === null
    ? coerceSchema(schema, withDefault(schema, normalized), options)
    : normalized;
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

export function coerceNumber(value: unknown): number {
  if (!isNumber(value)) {
    return Number(value).valueOf();
  }

  return value;
}
