import { type ToParam, toParamaterValue } from "../../schemas";
import type { ValueType } from "../../types";
import { isEqualValue } from "../../utils";
import { isArray } from "../../validate/validate-type";
import type { ParamaterValue } from "../types";

export const isNotInFunctionType = "nin";

export type IsNotInFunction<TLeft extends ParamaterValue = never, TRight extends ParamaterValue = never> = {
  type: typeof isNotInFunctionType;
  left: [TLeft] extends [never] ? ParamaterValue : TLeft;
  right: [TRight] extends [never] ? ParamaterValue : TRight;
};

export function isNotIn<
  const TLeft extends ParamaterValue | number | string | boolean | Date,
  const TRight extends ParamaterValue | number | string | boolean | Date,
>(left: TLeft, right: TRight): IsNotInFunction<ToParam<TLeft>, ToParam<TRight>> {
  return {
    type: isNotInFunctionType,
    left: toParamaterValue(left),
    right: toParamaterValue(right),
  };
}

export function isNotInFunction(left: ValueType | undefined, right: ValueType | undefined): boolean | undefined {
  if (!isArray(right) || left === undefined) {
    return undefined;
  }

  return !right.some((item) => isEqualValue(left, item));
}
