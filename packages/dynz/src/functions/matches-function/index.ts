import { type ToParam, toParamaterValue } from "../../schemas";
import type { ValueType } from "../../types";
import { assertIRegexp, parseIRegexp } from "../../utils/i-regexp";
import { isObject, isString } from "../../validate/validate-type";
import type { ParamaterValue } from "../types";

export const matchesFunctionType = "matches";

const isStatic = (value: unknown): value is { type: "st"; value: unknown } => isObject(value) && value.type === "st";

export type MatchesFunction<TLeft extends ParamaterValue = never, TRight extends ParamaterValue = never> = {
  type: typeof matchesFunctionType;
  left: [TLeft] extends [never] ? ParamaterValue : TLeft;
  right: [TRight] extends [never] ? ParamaterValue : TRight;
};

/**
 * Creates a predicate that is true when `left` matches the pattern `right`.
 *
 * `right` is an I-Regexp (RFC 9485) pattern, matched against the whole value. It can be a static
 * pattern or come from another field.
 *
 * @throws If `right` is a static pattern (a string or `v(...)`) that is not valid I-Regexp, so the
 *   mistake surfaces where the schema is built. A pattern from another field is checked when evaluated.
 *
 * @example
 * matches(ref("zip"), "[1-9][0-9]{3} ?[A-Z]{2}")
 * matches(ref("value"), ref("pattern"))
 */
export function matches<
  const TLeft extends ParamaterValue<string> | string,
  const TRight extends ParamaterValue<string> | string,
>(left: TLeft, right: TRight): MatchesFunction<ToParam<TLeft>, ToParam<TRight>> {
  const pattern = isString(right) ? right : isStatic(right) && isString(right.value) ? right.value : undefined;
  if (pattern !== undefined) {
    assertIRegexp(pattern);
  }

  return {
    type: matchesFunctionType,
    left: toParamaterValue(left),
    right: toParamaterValue(right),
  };
}

/**
 * Evaluates `matches`.
 *
 * Returns `undefined` ("no value") when the left value is missing, or the pattern is not a string
 * or not valid I-Regexp. A pattern can come from a referenced field, so an invalid one is treated
 * like any other unresolved parameter rather than an exception. This applies to static patterns too,
 * because only the resolved pattern reaches this function.
 */
export function matchesFunction(left: ValueType | undefined, right: ValueType | undefined): boolean | undefined {
  if (left === undefined || left === null || isString(right) === false) {
    return undefined;
  }

  const pattern = parseIRegexp(right);
  return pattern.valid ? new RegExp(pattern.ecmaScript, "u").test(left.toString()) : undefined;
}
