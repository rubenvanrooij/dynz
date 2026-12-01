import { type ToParam, toParamaterValue } from "../../schemas";
import type { ValueType } from "../../types";
import { parseIRegexp } from "../../utils/i-regexp";
import { isObject, isString } from "../../validate/validate-type";
import type { ParamaterValue } from "../types";

export const matchesFunctionType = "matches";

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
 * @example
 * matches(ref("zip"), "[1-9][0-9]{3} ?[A-Z]{2}")
 * matches(ref("value"), ref("pattern"))
 */
export function matches<
  const TLeft extends ParamaterValue<string> | string,
  const TRight extends ParamaterValue<string> | string,
>(left: TLeft, right: TRight): MatchesFunction<ToParam<TLeft>, ToParam<TRight>> {
  return {
    type: matchesFunctionType,
    left: toParamaterValue(left),
    right: toParamaterValue(right),
  };
}

/**
 * Checks the parts of a `matches` predicate that are fixed in the schema document.
 *
 * @throws If the predicate has `flags` (from documents written for an earlier version), or a static
 *   pattern (written in the document, not taken from data) that is not valid I-Regexp.
 */
export function assertValidMatchesFunction(input: MatchesFunction): void {
  const { flags } = input as MatchesFunction & { flags?: unknown };
  if (flags !== undefined) {
    throw new Error(`matches does not allow flags (got "${String(flags)}"); patterns are I-Regexp (RFC 9485)`);
  }

  const right = input.right;
  if (isObject(right) && right.type === "st" && isString(right.value)) {
    const pattern = parseIRegexp(right.value);
    if (!pattern.valid) {
      throw new Error(`Invalid I-Regexp pattern "${right.value}": ${pattern.error} at position ${pattern.position}`);
    }
  }
}

/**
 * Evaluates `matches`.
 *
 * Returns `undefined` ("no value") when the left value is missing, or the pattern is not a string
 * or not valid I-Regexp. A pattern can come from a referenced field, so an invalid one is treated
 * like any other unresolved parameter rather than an exception.
 */
export function matchesFunction(left: ValueType | undefined, right: ValueType | undefined): boolean | undefined {
  if (left === undefined || left === null || isString(right) === false) {
    return undefined;
  }

  const pattern = parseIRegexp(right);
  return pattern.valid ? new RegExp(pattern.ecmaScript, "u").test(left.toString()) : undefined;
}
