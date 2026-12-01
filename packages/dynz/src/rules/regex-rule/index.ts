import type { ErrorMessageFromRule, RuleFn, Schema } from "../../types";
import { compileIRegexp } from "../../utils/i-regexp";
import { isString } from "../../validate/validate-type";

/**
 * The pattern language of a `regex` rule or `matches` predicate.
 *
 * - `"ecmascript"` (default): a JavaScript pattern, matched as a search. Only guaranteed in JavaScript runtimes.
 * - `"i-regexp"`: an I-Regexp (RFC 9485) pattern, matched against the whole value. Portable across runtimes.
 */
export type RegexSyntax = "ecmascript" | "i-regexp";

export type RegexRule<T extends string = string> = {
  type: "regex";
  regex: T;
  code?: string | undefined;
  flags?: string | undefined;
  syntax?: RegexSyntax | undefined;
};

export type RegexRuleErrorMessage = ErrorMessageFromRule<RegexRule>;

/**
 * Creates a regex pattern validation rule for string fields.
 *
 * Rules are validation constraints that are attached to schema fields.
 * They define what values are valid and produce validation errors when violated.
 *
 * The pattern is an ECMAScript pattern and is only guaranteed to behave the same in JavaScript
 * runtimes. Use {@link buildPatternRule} for a portable I-Regexp pattern.
 *
 * @category Rule
 * @param regex - The regular expression pattern as a string
 * @param code - Optional custom error code for this validation
 * @returns A RegexRule that validates the string matches the pattern
 *
 * @example
 * // Validate phone number format
 * string({ rules: [regex('^\\d{3}-\\d{3}-\\d{4}$')] })
 *
 * @example
 * // Validate alphanumeric username
 * string({ rules: [regex('^[a-zA-Z0-9_]+$', 'invalid_username')] })
 *
 * @see {@link buildPatternRule} - Portable I-Regexp pattern rule
 * @see {@link email} - Built-in email validation rule
 * @see {@link minLength} - Minimum length validation
 * @see {@link maxLength} - Maximum length validation
 */
export function buildRegexRule<T extends string>(regex: T, flags?: string, code?: string): RegexRule<T> {
  return { type: "regex", regex, code, flags };
}

/**
 * Creates a portable pattern validation rule for string fields, using I-Regexp (RFC 9485).
 *
 * The pattern always matches the whole value, so it needs no `^` or `$` anchors; in I-Regexp
 * `^` and `$` are ordinary characters. Use `[0-9]` instead of `\d`, and `\p{…}` categories
 * instead of `\w`. Flags are not supported.
 *
 * @category Rule
 * @param pattern - The I-Regexp pattern
 * @param code - Optional custom error code for this validation
 * @returns A RegexRule with `syntax: "i-regexp"`
 *
 * @example
 * // Dutch postal code
 * string().pattern('[1-9][0-9]{3} ?[A-Z]{2}')
 *
 * @see {@link buildRegexRule} - ECMAScript pattern rule
 * @see {@link isIRegexp} - Check whether a pattern is valid I-Regexp
 */
export function buildPatternRule<T extends string>(pattern: T, code?: string): RegexRule<T> {
  return { type: "regex", regex: pattern, code, syntax: "i-regexp" };
}

/**
 * Compiles the rule's pattern.
 *
 * @throws If the rule has `syntax: "i-regexp"` together with `flags`, or a pattern that is not
 *   valid I-Regexp. Both are errors in the schema document, not in the validated value.
 */
function compileRegexRule(rule: RegexRule): RegExp {
  if (rule.syntax !== "i-regexp") {
    return new RegExp(rule.regex, rule.flags);
  }

  if (rule.flags !== undefined) {
    throw new Error(`regex rule with syntax "i-regexp" does not allow flags (got "${rule.flags}")`);
  }

  return compileIRegexp(rule.regex);
}

export const regexRule: RuleFn<Schema, RegexRule, RegexRuleErrorMessage> = ({ rule, value }) => {
  if (!isString(value)) {
    throw new Error("regexRule expects a string value");
  }

  const regex = compileRegexRule(rule);
  return regex.test(value)
    ? undefined
    : {
        code: "regex",
        regex: rule.regex,
        message: `The value ${value} does not match the regex ${rule.regex}`,
      };
};
