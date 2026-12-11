import { type ToParam, toParamaterValue } from "../../schemas";
import type { ValueType } from "../../types";
import { toComparable } from "../../utils/date-utils";
import type { ParamaterValue } from "../types";

export const greaterThanFunctionType = "gt";

export type GreaterThanFunction<TLeft extends ParamaterValue = never, TRight extends ParamaterValue = never> = {
  type: typeof greaterThanFunctionType;
  left: [TLeft] extends [never] ? ParamaterValue : TLeft;
  right: [TRight] extends [never] ? ParamaterValue : TRight;
};

/**
 * Creates a "greater than" predicate (left > right).
 *
 * Predicates are boolean expressions used in conditional logic. They evaluate
 * to true/false and are typically used with {@link conditional} rules or combined
 * with {@link and}/{@link or}.
 *
 * @category Predicate
 * @param left - The left operand (value, reference, or transformer)
 * @param right - The right operand (value, reference, or transformer)
 * @returns A Predicate that is true when left > right
 *
 * @example
 * // Check if age is greater than 18
 * gt(ref('age'), v(18))
 *
 * @example
 * // Compare two field values
 * gt(ref('price'), ref('cost'))
 *
 * @example
 * // Use with transformer
 * gt(age(ref('birthDate')), v(21))
 *
 * @see {@link gte} - Greater than or equal (>=)
 * @see {@link lt} - Less than (<)
 * @see {@link lte} - Less than or equal (<=)
 * @see {@link min} - Rule for minimum value validation
 */
export function gt<
  const TLeft extends ParamaterValue<number | Date> | number | Date,
  const TRight extends ParamaterValue<number | Date> | number | Date,
>(left: TLeft, right: TRight): GreaterThanFunction<ToParam<TLeft>, ToParam<TRight>> {
  return {
    type: greaterThanFunctionType,
    left: toParamaterValue(left),
    right: toParamaterValue(right),
  };
}

export function greaterThanFunction(left: ValueType | undefined, right: ValueType | undefined): boolean | undefined {
  if (left === undefined || right === undefined || left === null || right === null) {
    return undefined;
  }
  return toComparable(left) > toComparable(right);
}
