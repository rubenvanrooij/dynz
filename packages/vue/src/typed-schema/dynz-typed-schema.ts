import {
  type ObjectSchema,
  type ResourceStates,
  resolveProperty,
  type SchemaValues,
  type ValidateOptions,
  type ValidationResult,
  validate,
} from "dynz";
import { type MessageTransformerFunc, toFieldErrorList } from "../errors";
import { toAbsolutePath } from "../utils";

/**
 * Structural copy of VeeValidate's `TypedSchema` contract (v4). Declared locally so
 * `vee-validate` stays an optional peer instead of a hard dependency; the shape is
 * asserted against the real type in `dynz-typed-schema.test.ts`.
 */
export type VeeValidateTypedSchemaError = {
  path?: string;
  errors: string[];
};

export type VeeValidateTypedSchemaResult<TOutput> = {
  value?: TOutput | undefined;
  errors: VeeValidateTypedSchemaError[];
};

export type VeeValidateTypedSchema<TInput, TOutput = TInput> = {
  __type: "VVTypedSchema";
  parse(values: TInput): Promise<VeeValidateTypedSchemaResult<TOutput>>;
  describe(path?: string): { required: boolean; exists: boolean };
};

/**
 * Alters the raw dynz validation result before it is mapped onto VeeValidate's field
 * errors, e.g. to filter out errors for certain paths. Error paths are dynz' absolute
 * paths (`$.address.zip`, `$.tags.[1]`).
 */
export type ValidationResultTransformer<TSchema extends ObjectSchema<never>> = (
  result: ValidationResult<SchemaValues<TSchema>>,
  values: SchemaValues<TSchema>
) => ValidationResult<SchemaValues<TSchema>> | Promise<ValidationResult<SchemaValues<TSchema>>>;

export type DynzTypedSchemaOptions<TSchema extends ObjectSchema<never>> = {
  messageTransformer?: MessageTransformerFunc | undefined;

  /** Alters the dynz validation result; runs before `messageTransformer`. */
  transformResult?: ValidationResultTransformer<TSchema> | undefined;

  /**
   * Lets `describe()` resolve conditional `required` against the live values, which is
   * what backs VeeValidate's `meta.required`. Without it, conditions are resolved
   * against an empty value set.
   */
  getValues?: (() => Partial<SchemaValues<TSchema>>) | undefined;

  /** Lets `describe()` resolve `resourceRef`s in conditional `required` against these. */
  getResources?: (() => ResourceStates) | undefined;
};

/**
 * The VeeValidate counterpart of `@dynz/react-hook-form`'s `dynzResolver`: turns a
 * dynz schema into a VeeValidate typed schema.
 *
 * ```ts
 * const { values } = useForm({
 *   validationSchema: dynzTypedSchema(schema, currentValues),
 *   initialValues,
 * });
 *
 * // Opt the dynz condition composables in as well:
 * provideDynzContext({ schema, getValues: () => values });
 * ```
 *
 * @param schema the dynz schema to validate against
 * @param currentValues the persisted values; passing them enables mutability enforcement
 * @param schemaOptions forwarded to dynz' `validate`
 */
export function dynzTypedSchema<TSchema extends ObjectSchema<never>>(
  schema: TSchema,
  currentValues?: SchemaValues<TSchema>,
  schemaOptions?: ValidateOptions,
  options: DynzTypedSchemaOptions<TSchema> = {}
): VeeValidateTypedSchema<SchemaValues<TSchema>> {
  return {
    __type: "VVTypedSchema",

    async parse(values) {
      const raw = await validate(schema, currentValues, values, schemaOptions);
      const result = options.transformResult ? await options.transformResult(raw, values) : raw;

      if (result.success) {
        return { value: result.values, errors: [] };
      }

      return {
        value: undefined,
        errors: Object.entries(toFieldErrorList(result.errors, options.messageTransformer)).map(([path, errors]) => ({
          path,
          errors,
        })),
      };
    },

    describe(path) {
      if (path === undefined) {
        return { required: false, exists: true };
      }

      const context = {
        schema,
        values: options.getValues?.() ?? {},
        resources: options.getResources?.(),
        // the same moment as `parse`, so `meta.required` agrees with the errors
        now: schemaOptions?.now,
      };

      // `exists` is always reported as true: dynz treats a path it can't reach (including
      // one the schema doesn't declare) as not required rather than as an error, and
      // VeeValidate only reads `required` (for `meta.required`).
      try {
        return {
          required: resolveProperty("required", toAbsolutePath(path), true, context) !== false,
          exists: true,
        };
      } catch {
        // A value that doesn't match its schema (e.g. a string where an object is
        // declared) still throws; `meta.required` is computed during render, so never
        // let that escape.
        return { required: false, exists: false };
      }
    },
  };
}
