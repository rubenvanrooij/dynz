import { type ToParam, toParamaterValue } from "../../schemas";
import { SchemaType, type ValueType } from "../../types";
import { coerce } from "../../utils/coerce";
import { isString } from "../../validate/validate-type";
import type { ParamaterValue } from "../types";

export const trimFunctionType = "trim";

export type TrimFunction<TValue extends ParamaterValue = never> = {
  type: typeof trimFunctionType;
  value: [TValue] extends [never] ? ParamaterValue : TValue;
};

/**
 * Creates a transformer that strips leading and trailing whitespace from a string.
 *
 * Only ASCII whitespace is stripped: space, tab (`\t`), line feed (`\n`), vertical tab (`\v`),
 * form feed (`\f`) and carriage return (`\r`). Whitespace inside the string is kept, and so are
 * other Unicode spaces such as the no-break space (U+00A0). Every runtime can reproduce this set
 * exactly, unlike the Unicode whitespace sets of the built-in trim functions. Numbers and booleans
 * are converted to a string first.
 *
 * Returns `undefined` when the value cannot be resolved to a string.
 *
 * @category Transformer
 * @param value - The string (static string, reference or transformer)
 * @returns A Transformer that evaluates to a string
 *
 * @example
 * // The name must not be blank
 * object({ name: string().satisfies(gte(size(trim(ref('name'))), 1)) })
 *
 * @example
 * // A computed field holding the normalized email
 * expr(trim(lowercase(ref('email'))))
 *
 * @see {@link lowercase} - Converts a string to lowercase
 * @see {@link uppercase} - Converts a string to uppercase
 */
export function trim<const T extends ParamaterValue<string> | string>(value: T): TrimFunction<ToParam<T>> {
  return {
    type: trimFunctionType,
    value: toParamaterValue(value),
  };
}

// space, \t, \n, \v, \f, \r
const ASCII_WHITESPACE = new Set([0x20, 0x09, 0x0a, 0x0b, 0x0c, 0x0d]);

// An index scan rather than a regex: `/[ \t…]+$/` backtracks quadratically on a long run of
// whitespace that is not at the end (seconds for 50k spaces), and form values are untrusted input.
function trimAsciiWhitespace(str: string): string {
  let start = 0;
  let end = str.length;

  while (start < end && ASCII_WHITESPACE.has(str.charCodeAt(start))) {
    start++;
  }

  while (end > start && ASCII_WHITESPACE.has(str.charCodeAt(end - 1))) {
    end--;
  }

  return str.slice(start, end);
}

export function trimFunction(value: ValueType | undefined): string | undefined {
  const str = coerce(SchemaType.STRING, value);
  return isString(str) ? trimAsciiWhitespace(str) : undefined;
}
