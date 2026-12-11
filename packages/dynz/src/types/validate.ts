import type { ResourceResolvers, ResourceStates } from "../resource";
import type {
  AfterRuleErrorMessage,
  BeforeRuleErrorMessage,
  BoundaryDayRuleErrorMessage,
  CustomRuleErrorMessage,
  EmailRuleErrorMessage,
  EqualsRuleErrorMessage,
  IncludesRuleErrorMessage,
  IsNumericRuleErrorMessage,
  IsoDateRuleErrorMessage,
  MaxDateRuleErrorMessage,
  MaxEntriesRuleErrorMessage,
  MaxLengthRuleErrorMessage,
  MaxPrecisionRuleErrorMessage,
  MaxRuleErrorMessage,
  MaxSizeRuleErrorMessage,
  MimeTypeRuleErrorMessage,
  MinDateRuleErrorMessage,
  MinEntriesRuleErrorMessage,
  MinLengthRuleErrorMessage,
  MinRuleErrorMessage,
  MinSizeRuleErrorMessage,
  NotEqualsRuleErrorMessage,
  NotIncludesRuleErrorMessage,
  OneOfRuleErrorMessage,
  RegexRuleErrorMessage,
  SameCalendarRuleErrorMessage,
  SatisfiesRuleErrorMessage,
} from "../rules";
import type { NotOneOfRuleErrorMessage } from "../rules/not-one-off-rule";
import type { EnumValues } from "../schemas";
import type { BaseRule, ExtractResolvedRules } from "./rules";
import type { Schema, SchemaType, ValueType } from "./schema";
import type { ErrorMessageFromRule, JsonPrimitive } from "./utils";

export type ValidationSuccesResult<T> = {
  success: true;
  values: T;
};

export const ErrorCode = {
  IMMUTABLE: "immutable",
  INCLUDED: "included",
  REQRUIED: "required",
  TYPE: "type",
} as const;

export type ErrorCode = EnumValues<typeof ErrorCode>;

export type BaseErrorMessage<C = string, T = unknown, A = unknown, S extends Schema = Schema> = {
  /**
   * Defaults to the type safe code, but can be overwritten by
   * adding the code property to a rule
   */
  code: C;
  customCode: string;
  path: string;
  message: string;
  schema: S;
  value: T;
  current: A;
};

export type ImmutableErrorMessage = BaseErrorMessage & {
  code: typeof ErrorCode.IMMUTABLE;
};

export type IncludedErrorMessage = BaseErrorMessage & {
  code: typeof ErrorCode.INCLUDED;
};

export type RequiredErrorMessage = BaseErrorMessage & {
  code: typeof ErrorCode.REQRUIED;
};

export type TypeErrorMessage = BaseErrorMessage & {
  code: typeof ErrorCode.TYPE;
  expectedType: SchemaType;
};

export type RulesErrorrMessages<T extends Schema = Schema> = T extends object ? ErrorMessageFromRule<T> : never;

export type ErrorMessage =
  | ImmutableErrorMessage
  | IncludedErrorMessage
  | RequiredErrorMessage
  | TypeErrorMessage
  | AfterRuleErrorMessage
  | BeforeRuleErrorMessage
  | BoundaryDayRuleErrorMessage
  | CustomRuleErrorMessage
  | EmailRuleErrorMessage
  | EqualsRuleErrorMessage
  | NotEqualsRuleErrorMessage
  | IncludesRuleErrorMessage
  | NotIncludesRuleErrorMessage
  | IsNumericRuleErrorMessage
  | IsoDateRuleErrorMessage
  | MaxDateRuleErrorMessage
  | MaxEntriesRuleErrorMessage
  | MaxLengthRuleErrorMessage
  | MaxPrecisionRuleErrorMessage
  | MaxRuleErrorMessage
  | MaxSizeRuleErrorMessage
  | MimeTypeRuleErrorMessage
  | MinDateRuleErrorMessage
  | MinEntriesRuleErrorMessage
  | MinLengthRuleErrorMessage
  | MinRuleErrorMessage
  | MinSizeRuleErrorMessage
  | OneOfRuleErrorMessage
  | NotOneOfRuleErrorMessage
  | RegexRuleErrorMessage
  | SameCalendarRuleErrorMessage
  | SatisfiesRuleErrorMessage;

export type ValidationErrorResult = {
  success: false;
  errors: ErrorMessage[];
};

export type ValidationResult<T> = ValidationSuccesResult<T> | ValidationErrorResult;

export type SchemaWithValue<T extends Schema = Schema> = {
  value: ValueType<T["type"]>;
  schema: T;
};

export type CustomRuleFunction<
  TSchema extends Schema = Schema,
  TParams extends Record<string, unknown> = Record<string, unknown>,
> = (
  value: SchemaWithValue<TSchema>,
  params: TParams,
  path: string,
  schema: Schema
) =>
  | Promise<boolean | { success: false; [key: string]: JsonPrimitive }>
  | boolean
  | { success: false; [key: string]: JsonPrimitive };

export type CustomRuleMap = Record<string, CustomRuleFunction>;

export type ValidateOptions<TCustomRuleMap extends CustomRuleMap = CustomRuleMap> = {
  customRules?: TCustomRuleMap | undefined;

  /**
   * Whether or not to strip not included fields.
   * Defaults to `false`
   *
   * If set to true it will strip the included fields from the values
   * result instead of returning an 'included' error
   */
  stripNotIncludedValues?: boolean;

  /**
   * Resolvers by resource name. Before validating, every enabled resource in the schema is
   * looked up with these (see `evaluateResources`), so resource references resolve against
   * the outcomes. Without resolvers, resource references resolve to `undefined`.
   */
  resolvers?: ResourceResolvers | undefined;

  /**
   * The current time. Rules that depend on it (`age()`, `now()`) use this moment, so every
   * rule in one `validate` call sees the same time, and tests and servers can pin it.
   * Defaults to `new Date()`, read once when `validate` starts.
   *
   * @example
   * // A server that uses one moment for the whole request
   * await validate(schema, undefined, body, { now: requestTime })
   */
  now?: Date | undefined;
};

export type Context<T extends Schema = Schema> = {
  type: "validate";
  schema: T;

  /**
   * Will be set to true if current values is not undefined; if
   * current values is undefined, it will be set to false.
   */
  validateOptions: ValidateOptions;
  validateMutable: boolean;

  // current values
  currentValues: unknown;
  // new values
  values: unknown;
  /** States of the looked-up resources; resource references resolve against these. */
  resources?: ResourceStates | undefined;
  /** The current time for `age()` and `now()`: `ValidateOptions.now`, or the clock when `validate` started. */
  now?: Date | undefined;
};

export type ResolveContext<T extends Schema = Schema, A = unknown> = {
  schema: T;
  values: A;
  /** States of the looked-up resources; resource references resolve against these. */
  resources?: ResourceStates | undefined;
  /** The current time for `age()` and `now()`; the system clock when not set. */
  now?: Date | undefined;
};

export type ErrorMessageForRule<T extends BaseRule> = Omit<T, "type"> & BaseErrorMessage<T["type"]>;

export type ValidateRuleContext<
  T extends Schema,
  R extends ExtractResolvedRules<T> = ExtractResolvedRules<T>,
> = R extends BaseRule
  ? {
      // type and ruleType needed for proper type narrowing
      type: T["type"];
      ruleType: R["type"];
      schema: T;
      path: string;
      rule: R;
      value: ValueType<T["type"]>;
      context: Context<T>;
    }
  : never;

//ExtractResolvedRules<T>

export type ValidateRuleContextUnion<T extends Schema> = T extends object
  ? ValidateRuleContext<T, ExtractResolvedRules<T>>
  : never;

export type OmitBaseErrorMessageProps<T extends BaseErrorMessage> = T extends BaseErrorMessage
  ? Omit<T, keyof Omit<BaseErrorMessage, "message" | "code">>
  : never;

export type RuleValidatorFn<TSchema extends Schema> = (
  context: ValidateRuleContextUnion<TSchema>
) => OmitBaseErrorMessageProps<ErrorMessageForRule<ExtractResolvedRules<TSchema>>> | undefined;

export type CombineUnion<T> = {
  [K in T extends object ? keyof T : never]: T extends Record<K, infer V> ? V : never;
};
