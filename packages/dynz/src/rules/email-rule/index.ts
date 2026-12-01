import type { ErrorMessageFromRule, RuleFn, Schema } from "../../types";
import { compileIRegexp } from "../../utils/i-regexp";
import { isString } from "../../validate/validate-type";

export type EmailRule = {
  type: "email";
  code?: string | undefined;
};

export type EmailRuleErrorMessage = ErrorMessageFromRule<EmailRule>;

/**
 * Creates an email validation rule for string fields.
 *
 * Rules are validation constraints that are attached to schema fields.
 * They define what values are valid and produce validation errors when violated.
 *
 * @category Rule
 * @param code - Optional custom error code for this validation
 * @returns An EmailRule that validates the string is a valid email format
 *
 * @example
 * // Basic email validation
 * string({ rules: [email()] })
 *
 * @example
 * // With custom error code
 * string({ rules: [email('invalid_email_format')] })
 *
 * @see {@link regex} - For custom pattern validation
 * @see {@link minLength} - For minimum length validation
 */
export function buildEmailRule(code?: string): EmailRule {
  return { type: "email", code };
}

/**
 * The addresses the `email` rule accepts, as an I-Regexp (RFC 9485) pattern matched against the whole value.
 *
 * - Local part: one or more groups of letters, digits and `_ ' + -`, separated by single dots.
 *   So it can't start or end with a dot, or contain two dots in a row.
 * - Domain: one or more labels that start with a letter or digit, followed by letters, digits or `-`,
 *   each followed by a dot.
 * - Top-level domain: at least two letters.
 *
 * Letters are ASCII only, in either case.
 */
export const EMAIL_PATTERN =
  "[a-zA-Z0-9_'\\+\\-]+(\\.[a-zA-Z0-9_'\\+\\-]+)*@([a-zA-Z0-9][a-zA-Z0-9\\-]*\\.)+[a-zA-Z][a-zA-Z]+";

const EMAIL_REGEX = compileIRegexp(EMAIL_PATTERN);

export const emailRule: RuleFn<Schema, EmailRule, EmailRuleErrorMessage> = ({ value }) => {
  if (!isString(value)) {
    throw new Error("emailRule expects a string value");
  }

  return EMAIL_REGEX.test(value)
    ? undefined
    : {
        code: "email",
        message: `The value ${value} is not a valid email address`,
      };
};
