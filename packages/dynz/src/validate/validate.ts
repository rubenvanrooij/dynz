import { resolveProperty, resolveRules } from "../conditions";
import { resolve } from "../functions";
import { isPrivateValue, isValueMasked, type PrivateValue } from "../private";
import { evaluateResources } from "../resource";
import { validateRule } from "../rules";
import {
  type Context,
  ErrorCode,
  type Schema,
  SchemaType,
  type SchemaValues,
  type ValidateOptions,
  type ValidateRuleContextUnion,
  type ValidationResult,
  type ValidationSuccesResult,
} from "../types";
import { type CoerceSchemaOptions, coerceSchema, normalizeValue, withDefault } from "../utils";
import { isArray, isObject, validateType } from "./validate-type";

export async function validate<T extends Schema>(
  schema: T,
  currentValues: SchemaValues<T> | undefined,
  newValues: unknown,
  options: ValidateOptions = {}
): Promise<ValidationResult<SchemaValues<T>>> {
  // resources are looked up up front, against the submitted values (in rounds, see evaluateResources)
  const resources =
    options.resolvers === undefined ? undefined : await evaluateResources(schema, newValues, options.resolvers);

  return _validate(schema, { current: currentValues, new: newValues }, "$", {
    type: "validate",
    schema,
    validateOptions: options,
    validateMutable: currentValues !== undefined,
    currentValues: currentValues,
    values: newValues,
    resources,
    blankAsAbsent: options.blankAsAbsent,
  }) as Promise<ValidationResult<SchemaValues<T>>>;
}

export async function _validate<T extends Schema>(
  schema: T,
  values: { current: unknown; new: unknown },
  path: string,
  context: Context
): Promise<ValidationResult<unknown>> {
  /**
   * If the schema is not included we do not need to validate it
   */
  if (!resolveProperty("included", path, true, context)) {
    if (context.validateOptions.stripNotIncludedValues === true) {
      return {
        success: true,
        values: undefined,
      };
    }

    if (isDefined(values.new)) {
      return {
        success: false,
        errors: [
          {
            path,
            schema,
            value: values.new,
            current: values.current,
            customCode: ErrorCode.INCLUDED,
            code: ErrorCode.INCLUDED,
            message: `A value is present for a schema that is not included: ${path}`,
          },
        ],
      };
    }

    return {
      success: true,
      values: undefined,
    };
  }

  // static schema types must be in front of validation
  if (schema.type === SchemaType.EXPRESSION) {
    return {
      success: true,
      values: resolve(schema.value, path, context),
    };
  }

  // If the new value is masked; skip all validation and return the value immediately
  if (isValueMasked(schema, values.new)) {
    return {
      success: true,
      values: values.new,
    };
  }

  // Empty (undefined/null) values fall back to the schema default, so defaults reach
  // `required`, type checks, rules, and output — not just other fields' references
  // (see `normalizeValue`). The mutability check below compares `values.current`/`new`
  // without defaults, to distinguish "resubmitted same value" from "value was masked".
  const newValue = normalizeValue(schema, getValue(schema, path, values.new), {
    blankAsAbsent: context.blankAsAbsent,
  });
  const currentValue = withDefault(schema, getValue(schema, path, values.current));

  /**
   * if the schema is marked as not mutable; the value shuld still be the same
   */
  if (context.validateMutable && resolveProperty("mutable", path, true, context) === false) {
    if (valueChanged(schema, path, values.current, values.new, { blankAsAbsent: context.blankAsAbsent })) {
      return {
        success: false,
        errors: [
          {
            path,
            schema,
            value: values.new,
            current: values.current,
            customCode: ErrorCode.IMMUTABLE,
            code: ErrorCode.IMMUTABLE,
            message: `The value for a schema that is not mutable has changed: ${path}`,
          },
        ],
      };
    }
  }

  const isRequired = resolveProperty("required", path, true, context);

  /**
   * Validate required
   */
  if (isRequired && !isDefined(newValue)) {
    return {
      success: false,
      errors: [
        {
          path,
          schema,
          value: newValue,
          current: currentValue,
          customCode: ErrorCode.REQRUIED,
          code: ErrorCode.REQRUIED,
          message: `A required value is missing for schema: ${path}`,
        },
      ],
    };
  }

  /**
   * Early opt-out if not required and value is undefined; else we'll get validation errors later on
   */
  if (isRequired === false && !isDefined(newValue)) {
    return {
      success: true,
      values: undefined,
    };
  }

  /**
   * Type check
   */
  if (isDefined(newValue) && validateType(schema, newValue, path, context) === false) {
    const error = {
      path,
      schema,
      value: newValue,
      current: currentValue,
      customCode: ErrorCode.TYPE,
      code: ErrorCode.TYPE,
    } as const;

    return {
      success: false,
      errors: [
        {
          ...error,
          expectedType: schema.type,
          message: `The value for schema ${path} is not of type ${schema.type}`,
        },
      ],
    };
  }

  /**
   * Check rules
   */
  if (isDefined(newValue)) {
    for (const rule of resolveRules(schema, path, context)) {
      const result = await validateRule({
        type: schema.type,
        ruleType: rule.type,
        schema,
        path,
        rule,
        value: newValue,
        context,
      } as unknown as ValidateRuleContextUnion<T>);

      if (result !== undefined) {
        return {
          success: false,
          errors: [
            {
              ...result,
              schema,
              path,
              customCode: rule.code ? rule.code : result.code,
              value: newValue,
              current: currentValue,
            },
          ],
        };
      }
    }
  }

  /**
   * Validate nested fields on object
   */
  if (schema.type === SchemaType.OBJECT) {
    if (!isObject(newValue)) {
      throw new Error(`new value is not an object: ${newValue}`);
    }

    if (isDefined(currentValue) && !isObject(currentValue)) {
      throw new Error(`current value is not an object: ${currentValue}`);
    }

    const entries = await Promise.all(
      Object.entries(schema.fields).map(async ([key, innerSchema]) => ({
        key,
        result: await _validate(
          innerSchema,
          { current: currentValue?.[key], new: newValue[key] },
          `${path}.${key}`,
          context
        ),
      }))
    );

    let acc = { success: true, values: {} } as ValidationResult<Record<string, unknown>>;

    for (const { key, result } of entries) {
      if (acc.success) {
        if (result.success) {
          acc.values[key] = result.values;
        } else {
          acc = { success: false, errors: result.errors };
        }
      } else if (!result.success) {
        acc.errors.push(...result.errors);
      }
    }

    return acc;

    // return Object.entries(schema.fields).reduce<ValidationResult<Record<string, unknown>>>(
    //   (acc, [key, innerSchema]) => {
    //     const result = await _validate(
    //       innerSchema,
    //       {
    //         current: currentValue?.[key],
    //         new: newValue[key],
    //       },
    //       `${path}.${key}`,
    //       context
    //     );

    //     if (acc.success) {
    //       if (result.success) {
    //         acc.values[key] = result.values;
    //         return acc;
    //       }

    //       return {
    //         success: false,
    //         errors: result.errors,
    //       };
    //     }

    //     if (result.success) {
    //       return acc;
    //     }

    //     acc.errors.push(...result.errors);
    //     return acc;
    //   },
    //   { success: true, values: {} }
    // );
  }

  /**
   * Validate array
   */
  if (schema.type === SchemaType.ARRAY) {
    if (!isArray(newValue)) {
      throw new Error(`new value is not an array: ${newValue}`);
    }

    if (isDefined(currentValue) && !isArray(currentValue)) {
      throw new Error(`current value is not an array: ${currentValue}`);
    }

    const newContext = {
      ...context,
      // We do not validate mutable values in arrays, as they are always mutable
      validateMutable: false,
    };

    const results = await Promise.all(
      newValue.map((cur: unknown, index: number) =>
        _validate(
          schema.schema,
          {
            current: currentValue?.[index],
            new: cur,
          },
          `${path}.[${index}]`,
          newContext
        )
      )
    );

    let acc = { success: true, values: [] } as ValidationResult<unknown[]>;

    for (const result of results) {
      if (acc.success) {
        if (result.success) {
          acc.values.push(result.values);
        } else {
          acc = { success: false, errors: result.errors };
        }
      } else if (!result.success) {
        acc.errors.push(...result.errors);
      }
    }

    return acc;
  }

  /**
   * Validate discriminated union - find the matching member by the discriminator key value.
   */
  if (schema.type === SchemaType.DISCRIMINATED_UNION) {
    if (!isObject(newValue)) {
      throw new Error(`new value is not an object: ${newValue}`);
    }

    if (isDefined(currentValue) && !isObject(currentValue)) {
      throw new Error(`current value is not an object: ${currentValue}`);
    }

    const discriminatorValue = newValue[schema.key];
    const matchingMember = schema.schemas.find((s) => s[schema.key] === discriminatorValue);

    if (matchingMember === undefined) {
      return {
        success: false,
        errors: [
          {
            path,
            schema,
            value: newValue,
            current: currentValue,
            customCode: ErrorCode.TYPE,
            code: ErrorCode.TYPE,
            expectedType: schema.type,
            message: `The value for schema ${path} does not match any member of the discriminated union (key: ${schema.key}=${String(discriminatorValue)})`,
          },
        ],
      };
    }

    const entries = await Promise.all(
      Object.entries(matchingMember).map(async ([key, innerSchema]) => {
        if (typeof innerSchema === "string" || typeof innerSchema === "boolean" || typeof innerSchema === "number") {
          return {
            key,
            result: {
              success: true,
              values: innerSchema,
            } as ValidationSuccesResult<unknown>,
          };
        }

        return {
          key,
          result: await _validate(
            innerSchema,
            { current: currentValue?.[key], new: newValue[key] },
            `${path}.${key}`,
            context
          ),
        };
      })
    );

    let acc = { success: true, values: {} } as ValidationResult<Record<string, unknown>>;

    for (const { key, result } of entries) {
      if (acc.success) {
        if (result.success) {
          acc.values[key] = result.values;
        } else {
          acc = { success: false, errors: result.errors };
        }
      } else if (!result.success) {
        acc.errors.push(...result.errors);
      }
    }

    return acc;
  }

  return {
    success: true,
    values: newValue,
  };
}

/**
 * Returns the precision of a number
 * e.g. 1.23 resolves in a precision of 2
 *
 * @param value the number value the precision needs to be determined for
 * @returns the precision
 */
// function getPrecision(value: number): number {
//   return (value.toString().split(".")[1] || "").length;
// }

/**
 * Determines based on the schema and the current and new value whether the value has changed
 * @param schema
 * @param path
 * @param currentValue
 * @param newValue
 * @returns
 */
function valueChanged<T>(
  schema: Schema,
  path: string,
  currentValue: T | PrivateValue<T>,
  newValue: T | PrivateValue<T>,
  options: CoerceSchemaOptions
): boolean {
  // compare what the values normalize to, so resubmitting " abc " for "abc" on a trimmed field
  // (or "" for no value with `blankAsAbsent`) is not a change
  const normalize = (value: unknown) => JSON.stringify(coerceSchema(schema, value, options));

  if (schema.private) {
    if (!isPrivateValue(currentValue) || !isPrivateValue(newValue)) {
      throw new Error(
        `Expected private values for schema ${path}, but got: currentValue=${currentValue}, newValue=${newValue}`
      );
    }

    return (
      currentValue.state === "plain" &&
      newValue.state === "plain" &&
      normalize(currentValue.value) !== normalize(newValue.value)
    );
  }

  return normalize(currentValue) !== normalize(newValue);
}

function getValue(schema: Schema, path: string, value: unknown): unknown {
  if (schema.private) {
    if (!isDefined(value)) {
      return undefined;
    }

    if (!isPrivateValue(value)) {
      throw new Error(`Expected a private value for schema ${path}, but got: ${value}`);
    }
    return value.value;
  }

  return value;
}

function isDefined<T>(value: T | undefined | null): value is T {
  return value !== undefined && value !== null;
}
