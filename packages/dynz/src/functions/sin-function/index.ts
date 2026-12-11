import type { ToParam } from "../../schemas";
import type { ValueType } from "../../types";
import { coerceNumber } from "../../utils";
import { isNumber } from "../../validate/validate-type";
import { val } from "../builders";
import type { ParamaterValue } from "../types";

export const sinFunctionType = "sin";

export type SinFunction<TValue extends ParamaterValue = never> = {
  type: typeof sinFunctionType;
  value: [TValue] extends [never] ? ParamaterValue : TValue;
};

/**
 * Creates a sine transformer that calculates the sine of a value (in degrees).
 *
 * Transformers compute values that can be used as inputs to rules or predicates.
 * The sine transformer applies the mathematical sine function to the input value.
 *
 * @category Transformer
 * @param value - The angle in degrees (reference, static value, or another transformer)
 * @returns A Transformer that computes sin(value)
 *
 * @example
 * // Calculate the sine of an angle field
 * sin(ref('angleInDegrees'))
 *
 * @example
 * // Use in a predicate to check sine value bounds
 * gte(sin(ref('rotation')), v(-1))
 *
 * @example
 * // Combine with other transformers
 * sum(sin(ref('angle')), cos(ref('angle')))
 *
 * @see {@link cos} - Cosine transformer
 * @see {@link tan} - Tangent transformer
 */
export function sin<const T extends ParamaterValue<number> | number>(value: T): SinFunction<ToParam<T>> {
  return {
    type: sinFunctionType,
    value: (isNumber(value) ? val(value) : value) as ToParam<T>,
  };
}

export function sinFunction(value: ValueType | undefined): number | undefined {
  const degrees = coerceNumber(value);
  return degrees === undefined ? undefined : Math.sin((degrees * Math.PI) / 180);
}
