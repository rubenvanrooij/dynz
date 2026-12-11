import type { ToParam } from "../../schemas";
import type { ValueType } from "../../types";
import { toDate } from "../../utils/date-utils";
import { isDate } from "../../validate/validate-type";
import { val } from "../builders";
import type { ParamaterValue } from "../types";

export const ageFunctionType = "age";

export type AgeFunction<TValue extends ParamaterValue = never> = {
  type: typeof ageFunctionType;
  value: [TValue] extends [never] ? ParamaterValue : TValue;
};

/**
 * Creates an age transformer that calculates the age in years from a date.
 *
 * Transformers compute values that can be used as inputs to rules or predicates.
 * The age transformer calculates how many complete years have passed since
 * the given date (typically a birth date), up to `validate`'s `now` option (the current time
 * by default). Years are counted on the UTC calendar, so the result is the same wherever it runs.
 *
 * @category Transformer
 * @param value - The date value to calculate age from (reference or static date)
 * @returns A Transformer that computes the age in years
 *
 * @example
 * // Check if user is at least 18 years old
 * gte(age(ref('birthDate')), v(18))
 *
 * @example
 * // Conditional validation based on age
 * conditional({
 *   when: lte(age(ref('birthDate')), v(18)),
 *   then: equals(v(true), 'Parental approval required for minors')
 * })
 *
 * @example
 * // Different age requirements by country
 * conditional(
 *   { when: and(eq(ref('country'), v('US')), lte(age(ref('birthDate')), v(21))), then: equals(v(true)) },
 *   { when: and(eq(ref('country'), v('EU')), lte(age(ref('birthDate')), v(18))), then: equals(v(true)) }
 * )
 *
 * @see {@link minDate} - Rule for minimum date validation
 * @see {@link maxDate} - Rule for maximum date validation
 */
export function age<const T extends ParamaterValue<Date> | Date>(value: T): AgeFunction<ToParam<T>> {
  return {
    type: ageFunctionType,
    value: (isDate(value) ? val(value) : value) as ToParam<T>,
  };
}

/**
 * Whole years from `birthDate` to `now`, counted on the UTC calendar like the other date
 * functions, so the answer doesn't depend on the time zone of the machine it runs on. A year
 * counts from the same month and day: someone born on 29 February turns a year older on 1 March
 * in a non-leap year.
 */
function getAge(birthDate: Date, now: Date): number {
  const years = now.getUTCFullYear() - birthDate.getUTCFullYear();
  const months = now.getUTCMonth() - birthDate.getUTCMonth();
  const beforeBirthday = months < 0 || (months === 0 && now.getUTCDate() < birthDate.getUTCDate());
  return beforeBirthday ? years - 1 : years;
}

/**
 * @param value - The birth date
 * @param now - The moment to count to; `validate` passes its `now` option. Defaults to the clock.
 */
export function ageFunction(value: ValueType | undefined, now: Date = new Date()) {
  const date = toDate(value);
  return date ? getAge(date, now) : undefined;
}
