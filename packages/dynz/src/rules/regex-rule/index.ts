import type { ErrorMessageFromRule, RuleFn, Schema } from "../../types";
import { assertIRegexp, compileIRegexp } from "../../utils/i-regexp";
import { isString } from "../../validate/validate-type";

/**
 * A pattern rule. `regex` is an I-Regexp (RFC 9485) pattern, matched against the whole value.
 */
export type RegexRule<T extends string = string> = {
  type: "regex";
  regex: T;
  code?: string | undefined;
};

export type RegexRuleErrorMessage = ErrorMessageFromRule<RegexRule>;

/**
 * Creates a pattern validation rule for string fields, using I-Regexp (RFC 9485).
 *
 * I-Regexp is a regular expression subset that every runtime interprets the same way:
 * - The pattern always matches the whole value, so it needs no anchors. `^` and `$` are ordinary characters.
 * - `.` matches any character except `\n` and `\r`.
 * - There are no flags, capture groups, lookaround, backreferences or lazy quantifiers.
 * - Use `[0-9]` instead of `\d`, and `\p{…}` categories such as `\p{L}` instead of `\w`.
 *
 * @category Rule
 * @param pattern - The I-Regexp pattern
 * @param code - Optional custom error code for this validation
 * @returns A RegexRule that validates the whole string matches the pattern
 * @throws If the pattern is not valid I-Regexp, so a mistake surfaces where the schema is built.
 *
 * @example
 * // Dutch postal code
 * string().pattern('[1-9][0-9]{3} ?[A-Z]{2}')
 *
 * @example
 * // Case-insensitive match: list both cases
 * string().pattern('[Yy][Ee][Ss]', 'answer_yes')
 *
 * @see {@link isIRegexp} - Check whether a pattern is valid I-Regexp
 * @see {@link email} - Built-in email validation rule
 */
export function buildPatternRule<T extends string>(pattern: T, code?: string): RegexRule<T> {
  assertIRegexp(pattern);
  return { type: "regex", regex: pattern, code };
}

export const regexRule: RuleFn<Schema, RegexRule, RegexRuleErrorMessage> = ({ rule, value }) => {
  if (!isString(value)) {
    throw new Error("regexRule expects a string value");
  }

  // An invalid pattern is an error in the schema document, not in the value: compileIRegexp throws.
  const regex = compileIRegexp(rule.regex);
  return regex.test(value)
    ? undefined
    : {
        code: "regex",
        regex: rule.regex,
        message: `The value ${value} does not match the regex ${rule.regex}`,
      };
};
