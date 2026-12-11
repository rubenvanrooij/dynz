import type { ErrorMessageFromRule, RuleFn, Schema } from "../../types";
import { compileIRegexp } from "../../utils/i-regexp";
import { parseDateTime } from "../../utils/parse-date-time";
import { isString } from "../../validate/validate-type";

export type IsoDateRule = {
  type: "iso_date";
  code?: string | undefined;
};

export type IsoDateRuleErrorMessage = ErrorMessageFromRule<IsoDateRule>;

/**
 * Creates a rule that checks a string is a calendar date in the form `yyyy-MM-dd`.
 *
 * Use it for dates without a time or zone, such as a birthdate or a due day. The value must be a
 * real day: `2024-02-29` passes, `2023-02-29` and `2023-02-31` fail. Date-times such as
 * `2024-03-01T12:00:00Z` fail too.
 *
 * The date functions (`age()`, `dateAdd()`, `gt`, `lte`, ...) read such a string as midnight UTC,
 * so combine this rule with `satisfies` for range checks.
 *
 * @category Rule
 * @param code - Optional custom error code for this validation
 * @returns An IsoDateRule that validates the string is a calendar date
 *
 * @example
 * // At least 18 years old
 * string().isoDate().satisfies(gte(age(ref('birthdate')), 18), 'too_young')
 *
 * @see {@link ISO_DATE_PATTERN} - The pattern, for use with `pattern()`
 */
export function buildIsoDateRule(code?: string): IsoDateRule {
  return { type: "iso_date", code };
}

/**
 * The shape the `iso_date` rule accepts, as an I-Regexp (RFC 9485) pattern matched against the whole
 * value: four digits for the year, two for the month and two for the day, separated by `-`
 * (RFC 3339 `full-date`).
 *
 * The pattern checks the shape only. It also matches days that don't exist, such as `2023-02-31`;
 * the `iso_date` rule rejects those as well.
 */
export const ISO_DATE_PATTERN = "[0-9]{4}-[0-9]{2}-[0-9]{2}";

const ISO_DATE_REGEX = compileIRegexp(ISO_DATE_PATTERN);

/** Whether `value` is a `yyyy-MM-dd` string naming a day that exists. */
const isIsoDate = (value: string): boolean => ISO_DATE_REGEX.test(value) && parseDateTime(value) !== undefined;

export const isoDateRule: RuleFn<Schema, IsoDateRule, IsoDateRuleErrorMessage> = ({ value }) => {
  if (!isString(value)) {
    throw new Error("isoDateRule expects a string value");
  }

  return isIsoDate(value)
    ? undefined
    : {
        code: "iso_date",
        message: `The value ${value} is not a calendar date in the form yyyy-MM-dd`,
      };
};
