import type { ToParam } from "../../schemas";
import type { ValueType } from "../../types";
import { coerceNumber } from "../../utils";
import { isNumber } from "../../validate/validate-type";
import { val } from "../builders";
import type { ParamaterValue } from "../types";

export const floorFunctionType = "floor";

export type FloorFunction<TValue extends ParamaterValue = never> = {
  type: typeof floorFunctionType;
  value: [TValue] extends [never] ? ParamaterValue : TValue;
};

/**
 * Creates a floor transformer that rounds a value down to the nearest integer.
 *
 * Transformers compute values that can be used as inputs to rules or predicates.
 * The floor transformer applies the mathematical floor function, always
 * rounding toward negative infinity.
 *
 * @category Transformer
 * @param value - The numeric value to round down (reference, static value, or another transformer)
 * @returns A Transformer that computes floor(value)
 *
 * @example
 * // Round down a calculated quantity
 * floor(divide(ref('budget'), ref('unitPrice')))
 *
 * @example
 * // Calculate complete groups
 * floor(divide(ref('items'), v(12)))
 *
 * @example
 * // Use in validation for whole number check
 * eq(ref('value'), floor(ref('value')))
 *
 * @see {@link ceil} - Ceiling transformer (rounds up)
 */
export function floor<const T extends ParamaterValue<number> | number>(value: T): FloorFunction<ToParam<T>> {
  return {
    type: floorFunctionType,
    value: (isNumber(value) ? val(value) : value) as ToParam<T>,
  };
}

export function floorFunction(value: ValueType | undefined): number | undefined {
  const n = coerceNumber(value);
  return n === undefined ? undefined : Math.floor(n);
}
