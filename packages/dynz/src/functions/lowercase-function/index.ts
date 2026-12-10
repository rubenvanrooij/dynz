import { type ToParam, toParamaterValue } from "../../schemas";
import { SchemaType, type ValueType } from "../../types";
import { coerce } from "../../utils/coerce";
import { isString } from "../../validate/validate-type";
import type { ParamaterValue } from "../types";

export const lowercaseFunctionType = "lowercase";

export type LowercaseFunction<TValue extends ParamaterValue = never> = {
  type: typeof lowercaseFunctionType;
  value: [TValue] extends [never] ? ParamaterValue : TValue;
};

/**
 * Creates a transformer that converts a string to lowercase.
 *
 * Uses the Unicode default case mapping, independent of locale: `I` always becomes `i`, never
 * the Turkish dotless `ı`. Numbers and booleans are converted to a string first.
 *
 * Returns `undefined` when the value cannot be resolved to a string.
 *
 * @category Transformer
 * @param value - The string (static string, reference or transformer)
 * @returns A Transformer that evaluates to a string
 *
 * @example
 * // The confirmation must match the email, ignoring case
 * object({
 *   email: string(),
 *   confirmEmail: string().satisfies(eq(lowercase(ref('confirmEmail')), lowercase(ref('email')))),
 * })
 *
 * @example
 * // A computed field holding the normalized email
 * expr(lowercase(ref('email')))
 *
 * @see {@link uppercase} - Converts a string to uppercase
 * @see {@link trim} - Strips leading and trailing whitespace
 */
export function lowercase<const T extends ParamaterValue<string> | string>(value: T): LowercaseFunction<ToParam<T>> {
  return {
    type: lowercaseFunctionType,
    value: toParamaterValue(value),
  };
}

export function lowercaseFunction(value: ValueType | undefined): string | undefined {
  const str = coerce(SchemaType.STRING, value);
  return isString(str) ? str.toLowerCase() : undefined;
}
