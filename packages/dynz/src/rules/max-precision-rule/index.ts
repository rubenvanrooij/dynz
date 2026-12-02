import { type ParamaterValue, resolveExpected } from "../../functions";
import { type ErrorMessageFromRule, type RuleFn, type Schema, SchemaType } from "../../types";
import { isNumber } from "../../validate/validate-type";

export type MaxPrecisionRule<T extends ParamaterValue<number> = ParamaterValue<number>> = {
  type: "max_precision";
  maxPrecision: T;
  code?: string | undefined;
};

export type MaxPrecisionRuleErrorMessage = ErrorMessageFromRule<MaxPrecisionRule, number, "maxPrecision">;

export function buildMaxPrecisionRule<T extends ParamaterValue<number> = ParamaterValue<number>>(
  maxPrecision: T,
  code?: string
): MaxPrecisionRule<T> {
  return { maxPrecision, type: "max_precision", code };
}

export const maxPrecisionRule: RuleFn<Schema, MaxPrecisionRule, MaxPrecisionRuleErrorMessage> = ({
  value,
  rule,
  path,
  context,
}) => {
  if (!isNumber(value)) {
    throw new Error("maxPrecisionRule expects a number value");
  }

  const maxPrecision = resolveExpected(rule.maxPrecision, path, context, SchemaType.NUMBER);

  if (maxPrecision === undefined) {
    return undefined;
  }

  const precision = getPrecision(value);
  return maxPrecision >= precision
    ? undefined
    : {
        code: "max_precision",
        maxPrecision,
        message: `The value ${value} for schema ${path} has a precision of ${precision}, which is greater than the maximum precision of ${maxPrecision}`,
      };
};

/**
 * Returns the precision of a number: the number of digits after the decimal
 * point in the shortest round-trip decimal form of the number, written without
 * exponent. e.g. 1.23 → 2, 1e-7 → 7, 1.5e21 → 0.
 *
 * `toString()` gives the shortest round-trip form, but switches to exponent
 * notation below 1e-6 and from 1e21. Splitting off the exponent and shifting
 * the mantissa's decimals by it gives the count without exponent.
 *
 * @param value the number value the precision needs to be determined for
 * @returns the precision
 */
function getPrecision(value: number): number {
  const [mantissa = "", exponent = "0"] = value.toString().split("e");
  const mantissaDecimals = (mantissa.split(".")[1] ?? "").length;
  return Math.max(0, mantissaDecimals - Number(exponent));
}
