import type { ErrorMessageFromRule, RuleFn, Schema } from "../../types";
import { compileIRegexp } from "../../utils/i-regexp";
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
  return { type: "regex", regex: pattern, code };
}

/**
 * Compiles the rule's pattern.
 *
 * @throws If the rule has `flags` (from documents written for an earlier version) or a pattern
 *   that is not valid I-Regexp. Both are errors in the schema document, not in the validated value.
 */
function compileRegexRule(rule: RegexRule): RegExp {
  const { flags } = rule as RegexRule & { flags?: unknown };
  if (flags !== undefined) {
    throw new Error(`regex rule does not allow flags (got "${String(flags)}"); patterns are I-Regexp (RFC 9485)`);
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
