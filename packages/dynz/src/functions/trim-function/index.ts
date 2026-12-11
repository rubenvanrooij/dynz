import { type ToParam, toParamaterValue } from "../../schemas";
import { SchemaType, type ValueType } from "../../types";
import { coerce } from "../../utils/coerce";
import { trimAsciiWhitespace } from "../../utils/trim";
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

export function trimFunction(value: ValueType | undefined): string | undefined {
  const str = coerce(SchemaType.STRING, value);
  return isString(str) ? trimAsciiWhitespace(str) : undefined;
}
