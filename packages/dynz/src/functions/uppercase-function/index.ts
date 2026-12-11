import { type ToParam, toParamaterValue } from "../../schemas";
import { SchemaType, type ValueType } from "../../types";
import { coerce } from "../../utils/coerce";
import { isString } from "../../validate/validate-type";
import type { ParamaterValue } from "../types";

export const uppercaseFunctionType = "uppercase";

export type UppercaseFunction<TValue extends ParamaterValue = never> = {
  type: typeof uppercaseFunctionType;
  value: [TValue] extends [never] ? ParamaterValue : TValue;
};

/**
 * Creates a transformer that converts a string to uppercase.
 *
 * Uses the Unicode default case mapping, independent of locale: `i` always becomes `I`, never
 * the Turkish dotted `İ`. The result can be longer than the input (`"straße"` becomes
 * `"STRASSE"`). Numbers and booleans are converted to a string first.
 *
 * Returns `undefined` when the value cannot be resolved to a string.
 *
 * @category Transformer
 * @param value - The string (static string, reference or transformer)
 * @returns A Transformer that evaluates to a string
 *
 * @example
 * // A computed field holding the postcode in capitals
 * expr(uppercase(ref('postcode')))
 *
 * @example
 * // Only when the country code is "NL", whatever case it was typed in
 * eq(uppercase(ref('country')), 'NL')
 *
 * @see {@link lowercase} - Converts a string to lowercase
 * @see {@link trim} - Strips leading and trailing whitespace
 */
export function uppercase<const T extends ParamaterValue<string> | string>(value: T): UppercaseFunction<ToParam<T>> {
  return {
    type: uppercaseFunctionType,
    value: toParamaterValue(value),
  };
}

export function uppercaseFunction(value: ValueType | undefined): string | undefined {
  const str = coerce(SchemaType.STRING, value);
  return isString(str) ? str.toUpperCase() : undefined;
}
