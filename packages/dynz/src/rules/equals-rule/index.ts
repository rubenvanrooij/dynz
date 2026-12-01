import { type ParamaterValue, resolveExpected } from "../../functions";
import type { ErrorMessageFromRule, ExtractResolvedRules, RuleFn, Schema } from "../../types";
import { isEqualValue } from "../../utils";

export type EqualsRule<T extends ParamaterValue = ParamaterValue> = {
  type: "equals";
  equals: T;
  code?: string | undefined;
};

export type EqualsRuleErrorMessage = ErrorMessageFromRule<Omit<EqualsRule, "equals"> & { equals: unknown }>;

/**
 * Creates an equality validation rule that checks if a field equals a specific value.
 *
 * Rules are validation constraints that are attached to schema fields.
 * They define what values are valid and produce validation errors when violated.
 *
 * **Note:** This is different from the {@link eq} predicate! This rule validates
 * field values, while `eq()` is a boolean expression for conditional logic.
 *
 * Like every other rule, `equals` passes when its parameter can't be resolved: the referenced
 * field is empty, not included, or has the wrong type. For a password confirmation that must
 * also fail while the password is still empty, make the password field (or the confirmation
 * field) required.
 *
 * @category Rule
 * @param equals - The value the field must equal (static value or reference)
 * @param code - Optional custom error code for this validation
 * @returns An EqualsRule that validates value === equals
 *
 * @example
 * // Field must equal a static value
 * string({ rules: [equals(v('expected'))] })
 *
 * @example
 * // Password confirmation must match password (password is required, so an empty password fails there)
 * object({ password: string(), confirmPassword: string().equals(ref('password')) })
 *
 * @example
 * // Use in conditional rule - require true for certain conditions
 * boolean({
 *   rules: [
 *     conditional({
 *       when: eq(ref('age'), v(17)),
 *       then: equals(v(true), 'Parental approval required')
 *     })
 *   ]
 * })
 *
 * @see {@link eq} - Equality predicate (for conditional logic, not validation)
 * @see {@link neq} - Not equals predicate
 */
export function buildEqualsRule<T extends ParamaterValue>(equals: T, code?: string): EqualsRule<T> {
  return { equals, type: "equals", code };
}

// TODO: verify if we need to support more complex equal checks; e.g. nested data structures (maybe add it as an option??..)
export const equalsRule: RuleFn<Schema, Extract<ExtractResolvedRules<Schema>, EqualsRule>, EqualsRuleErrorMessage> = ({
  rule,
  value,
  path,
  context,
  schema,
}) => {
  const equals = resolveExpected(rule.equals, path, context, schema.type);

  // An unresolved parameter (empty or excluded reference, wrong type) passes, like every other rule.
  if (equals === undefined) {
    return undefined;
  }

  return isEqualValue(equals, value)
    ? undefined
    : {
        code: "equals",
        equals: equals,
        message: `The value for schema ${path} does not equal ${equals}`,
      };
};
