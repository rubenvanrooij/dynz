import type { RegexSyntax } from "../../rules/regex-rule";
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
  flags?: string | undefined;
  syntax?: RegexSyntax | undefined;
};

/** Options for {@link matches}. */
export type MatchesOptions = { syntax: "i-regexp" } | { syntax?: "ecmascript" | undefined; flags?: string | undefined };

/**
 * Creates a predicate that is true when `left` matches the pattern `right`.
 *
 * Pass `{ syntax: "i-regexp" }` for a portable I-Regexp (RFC 9485) pattern that is matched against
 * the whole value. Without it, `right` is an ECMAScript pattern matched as a search, optionally
 * with `flags` (as a string, or as `{ flags }`).
 *
 * @example
 * matches(ref("zip"), "[0-9]{4} ?[A-Z]{2}", { syntax: "i-regexp" })
 * matches(ref("name"), "^abc$", "i")
 */
export function matches<
  const TLeft extends ParamaterValue<string> | string,
  const TRight extends ParamaterValue<string> | string,
>(left: TLeft, right: TRight, options?: string | MatchesOptions): MatchesFunction<ToParam<TLeft>, ToParam<TRight>> {
  const { flags, syntax } =
    typeof options === "object" ? { flags: undefined, ...options } : { flags: options, syntax: undefined };

  return {
    type: matchesFunctionType,
    left: toParamaterValue(left),
    right: toParamaterValue(right),
    flags,
    ...(syntax === undefined ? {} : { syntax }),
  };
}

/**
 * Checks the parts of a `matches` predicate that are fixed in the schema document.
 *
 * @throws If the predicate has `syntax: "i-regexp"` together with `flags`, or a static pattern
 *   (written in the document, not taken from data) that is not valid I-Regexp.
 */
export function assertValidMatchesFunction(input: MatchesFunction): void {
  if (input.syntax !== "i-regexp") {
    return;
  }

  if (input.flags !== undefined) {
    throw new Error(`matches with syntax "i-regexp" does not allow flags (got "${input.flags}")`);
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
 * Returns `undefined` ("no value") when the left value is missing, the pattern is not a string, or,
 * with `syntax: "i-regexp"`, the pattern is not valid I-Regexp. A pattern can come from a referenced
 * field, so an invalid one is treated like any other unresolved parameter rather than an exception.
 */
export function matchesFunction(
  left: ValueType | undefined,
  right: ValueType | undefined,
  flags?: string,
  syntax?: RegexSyntax
): boolean | undefined {
  if (left === undefined || left === null || isString(right) === false) {
    return undefined;
  }

  if (syntax !== "i-regexp") {
    return new RegExp(right, flags).test(left.toString());
  }

  const pattern = parseIRegexp(right);
  return pattern.valid ? new RegExp(pattern.ecmaScript, "u").test(left.toString()) : undefined;
}
