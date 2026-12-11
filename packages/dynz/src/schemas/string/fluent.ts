import type { ParamaterValue, Predicate } from "../../functions";
import {
  buildConditionalRule,
  buildCustomRule,
  buildEmailRule,
  buildEqualsRule,
  buildIncludesRule,
  buildIsNumericRule,
  buildIsoDateRule,
  buildMaxLengthRule,
  buildMinLengthRule,
  buildNotEqualsRule,
  buildNotIncludesRule,
  buildNotOneOfRule,
  buildOneOfRule,
  buildPatternRule,
  buildSatisfiesRule,
  type ConditionalRule,
  type CustomRule,
  type EmailRule,
  type EqualsRule,
  type IncludesRule,
  type IsNumericRule,
  type IsoDateRule,
  type MaxLengthRule,
  type MinLengthRule,
  type NotEqualsRule,
  type NotIncludesRule,
  type NotOneOfRule,
  type OneOfRule,
  type RegexRule,
  type Rule,
  type SatisfiesRule,
} from "../../rules";
import type { JsonRecord, SchemaMeta } from "../../types";
import { SchemaType } from "../../types";
import { type ToParam, toParamaterValue } from "../shared";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Append R to the end of the tuple TRules */
type Push<TRules extends Rule[], R extends Rule> = [...TRules, R];

/** Map every element of a rule tuple to ConditionalRule (preserves length) */
type WrapConditionals<T extends Rule[]> = { [K in keyof T]: ConditionalRule };

// ---------------------------------------------------------------------------
// Rule-only builder  (exposed inside `when()` callbacks)
// No property setters — only rule-appending methods.
// ---------------------------------------------------------------------------

export type StrRuleBuilder<TRules extends Rule[]> = {
  readonly type: typeof SchemaType.STRING;
  readonly rules: TRules;

  min: <P extends ParamaterValue<number> | number>(
    min: P,
    code?: string
  ) => StrRuleBuilder<Push<TRules, MinLengthRule<ToParam<P>>>>;
  max: <P extends ParamaterValue<number> | number>(
    max: P,
    code?: string
  ) => StrRuleBuilder<Push<TRules, MaxLengthRule<ToParam<P>>>>;
  pattern: <P extends string>(pattern: P, code?: string) => StrRuleBuilder<Push<TRules, RegexRule<P>>>;
  email: (code?: string) => StrRuleBuilder<Push<TRules, EmailRule>>;
  equals: <P extends ParamaterValue<string> | string>(
    value: P,
    code?: string
  ) => StrRuleBuilder<Push<TRules, EqualsRule<ToParam<P>>>>;
  notEquals: <P extends ParamaterValue<string> | string>(
    value: P,
    code?: string
  ) => StrRuleBuilder<Push<TRules, NotEqualsRule<ToParam<P>>>>;
  isNumeric: (code?: string) => StrRuleBuilder<Push<TRules, IsNumericRule>>;
  isoDate: (code?: string) => StrRuleBuilder<Push<TRules, IsoDateRule>>;
  oneOf: <P extends ParamaterValue[]>(values: P, code?: string) => StrRuleBuilder<Push<TRules, OneOfRule<P>>>;
  notOneOf: <P extends ParamaterValue[]>(values: P, code?: string) => StrRuleBuilder<Push<TRules, NotOneOfRule<P>>>;
  includes: <P extends ParamaterValue | string>(
    value: P,
    code?: string
  ) => StrRuleBuilder<Push<TRules, IncludesRule<ToParam<P>>>>;
  notIncludes: <P extends ParamaterValue | string>(
    value: P,
    code?: string
  ) => StrRuleBuilder<Push<TRules, NotIncludesRule<ToParam<P>>>>;
  custom: <T extends Record<string, ParamaterValue>>(
    name: string,
    params?: T,
    code?: string
  ) => StrRuleBuilder<Push<TRules, CustomRule<T>>>;
  satisfies: <P extends Predicate>(predicate: P, code?: string) => StrRuleBuilder<Push<TRules, SatisfiesRule<P>>>;
};

// ---------------------------------------------------------------------------
// Full fluent builder
//
// Two type parameters keep rules and schema properties completely separate,
// so neither side needs Omit/intersection tricks.
//
// TRules  — the accumulated rules as a precise tuple (index-accessible)
// TProps  — the schema property bag (required, mutable, coerce, …)
// ---------------------------------------------------------------------------

export type StrFluent<TRules extends Rule[], TProps> = {
  readonly type: typeof SchemaType.STRING;
  /** Accumulated validation rules for this string */
  readonly rules: TRules;
} & TProps & {
    // — Rule methods —
    /** Sets minimum string length. @param min - Minimum character count. @param code - Optional error code */
    min: <P extends ParamaterValue<number> | number>(
      min: P,
      code?: string
    ) => StrFluent<Push<TRules, MinLengthRule<ToParam<P>>>, TProps>;
    /** Sets maximum string length. @param max - Maximum character count. @param code - Optional error code */
    max: <P extends ParamaterValue<number> | number>(
      max: P,
      code?: string
    ) => StrFluent<Push<TRules, MaxLengthRule<ToParam<P>>>, TProps>;
    /** Validates the whole string against a portable I-Regexp (RFC 9485) pattern. @param pattern - I-Regexp pattern, matched against the whole value. @param code - Optional error code */
    pattern: <P extends string>(pattern: P, code?: string) => StrFluent<Push<TRules, RegexRule<P>>, TProps>;
    /** Validates string is a valid email address. @param code - Optional error code */
    email: (code?: string) => StrFluent<Push<TRules, EmailRule>, TProps>;
    /** Validates string equals an exact value. @param value - Expected value. @param code - Optional error code */
    equals: <P extends ParamaterValue<string> | string>(
      value: P,
      code?: string
    ) => StrFluent<Push<TRules, EqualsRule<ToParam<P>>>, TProps>;
    /** Validates string does not equal an exact value. @param value - Forbidden value. @param code - Optional error code */
    notEquals: <P extends ParamaterValue<string> | string>(
      value: P,
      code?: string
    ) => StrFluent<Push<TRules, NotEqualsRule<ToParam<P>>>, TProps>;
    /** Validates string contains only numeric characters. @param code - Optional error code */
    isNumeric: (code?: string) => StrFluent<Push<TRules, IsNumericRule>, TProps>;
    /** Validates string is a calendar date in the form yyyy-MM-dd that exists (no time or offset). @param code - Optional error code */
    isoDate: (code?: string) => StrFluent<Push<TRules, IsoDateRule>, TProps>;
    /** Validates string is one of allowed values. @param values - Array of allowed values. @param code - Optional error code */
    oneOf: <P extends ParamaterValue[]>(values: P, code?: string) => StrFluent<Push<TRules, OneOfRule<P>>, TProps>;
    /** Validates string is not one of forbidden values. @param values - Array of forbidden values. @param code - Optional error code */
    notOneOf: <P extends ParamaterValue[]>(
      values: P,
      code?: string
    ) => StrFluent<Push<TRules, NotOneOfRule<P>>, TProps>;
    /** Validates string contains a given substring. @param value - Substring to find. @param code - Optional error code */
    includes: <P extends ParamaterValue | string>(
      value: P,
      code?: string
    ) => StrFluent<Push<TRules, IncludesRule<ToParam<P>>>, TProps>;
    /** Validates string does not contain a given substring. @param value - Substring that must not appear. @param code - Optional error code */
    notIncludes: <P extends ParamaterValue | string>(
      value: P,
      code?: string
    ) => StrFluent<Push<TRules, NotIncludesRule<ToParam<P>>>, TProps>;
    /** Adds a custom validation rule. @param name - Rule name. @param params - Rule parameters. @param code - Optional error code */
    custom: <T extends Record<string, ParamaterValue>>(
      name: string,
      params?: T,
      code?: string
    ) => StrFluent<Push<TRules, CustomRule<T>>, TProps>;

    /** Validates that a predicate holds (fails when it evaluates to false). @param predicate - Condition that must hold. @param code - Optional error code */
    satisfies: <P extends Predicate>(predicate: P, code?: string) => StrFluent<Push<TRules, SatisfiesRule<P>>, TProps>;

    // — Conditional rules —
    /** Applies rules conditionally based on a predicate. @param pred - Condition to evaluate. @param cb - Builder callback for conditional rules */
    when: <WRules extends Rule[]>(
      pred: Predicate,
      cb: (b: StrRuleBuilder<[]>) => StrRuleBuilder<WRules>
    ) => StrFluent<[...TRules, ...WrapConditionals<WRules>], TProps>;

    // — Property setters —
    /** Marks field as required or conditionally required. @param value - Boolean or predicate */
    setRequired: <P extends boolean | Predicate>(value: P) => StrFluent<TRules, TProps & { required: P }>;
    /** Marks field as optional (shorthand for setRequired(false)) */
    optional: () => StrFluent<TRules, TProps & { required: false }>;
    /** Controls if field can be modified after creation. @param value - Boolean or predicate */
    setMutable: <P extends boolean | Predicate>(value: P) => StrFluent<TRules, TProps & { mutable: P }>;
    /** Controls if field is included in output. @param value - Boolean or predicate */
    setIncluded: <P extends boolean | Predicate>(value: P) => StrFluent<TRules, TProps & { included: P }>;
    /** Marks field as private (masked in output). @param value - Boolean flag */
    setPrivate: <P extends boolean>(value: P) => StrFluent<TRules, TProps & { private: P }>;
    /** Enables automatic type coercion. @param value - Boolean flag */
    setCoerce: <P extends boolean>(value: P) => StrFluent<TRules, TProps & { coerce: P }>;
    /**
     * Strips leading and trailing whitespace (space, tab, line breaks) before the rules run.
     * The trimmed value is what `ref()` sees and what ends up in the validated output.
     * @param value - Boolean flag (defaults to `true`)
     */
    setTrim: <P extends boolean = true>(value?: P) => StrFluent<TRules, TProps & { trim: P }>;
    /**
     * Treats an empty or whitespace-only string as no value, so `default` and `required` apply
     * (an optional field left blank passes, a required one fails with `required`).
     * Overrides `ValidateOptions.blankAsAbsent` for this field.
     * @param value - Boolean flag (defaults to `true`)
     */
    setBlankAsAbsent: <P extends boolean = true>(value?: P) => StrFluent<TRules, TProps & { blankAsAbsent: P }>;
    /**
     * Sets a default value used whenever the field is left empty.
     *
     * The default satisfies `required`, is validated against the field's own rules just
     * like a supplied value would be, and appears in the validated output. A `ref()` to
     * this field from elsewhere in the schema resolves to the default too, when the
     * field itself is empty.
     *
     * @param value - Default string value
     */
    setDefault: (value: string) => StrFluent<TRules, TProps & { default: string }>;
    /** Attaches UI metadata for form rendering. @param config - UI configuration object */
    setUi: <TUI extends JsonRecord>(config: TUI) => StrFluent<TRules, TProps & { ui: TUI }>;
    /** Merges metadata (id, title, description, deprecated, custom keys) onto the schema. @param meta - Partial metadata object */
    setMeta: <M extends SchemaMeta>(meta: M) => StrFluent<TRules, TProps & { meta: M }>;
    /** Sets the description metadata field (shorthand for setMeta({ description })). @param description - Human-readable description */
    describe: (description: string) => StrFluent<TRules, TProps & { meta: SchemaMeta }>;
  };

// ---------------------------------------------------------------------------
// Runtime factories
// ---------------------------------------------------------------------------

function createRuleBuilder<TRules extends Rule[]>(rules: TRules): StrRuleBuilder<TRules> {
  const push = <R extends Rule>(rule: R): StrRuleBuilder<Push<TRules, R>> =>
    createRuleBuilder([...rules, rule] as Push<TRules, R>);

  return {
    type: SchemaType.STRING,
    rules,
    min: <P extends ParamaterValue<number> | number>(min: P, code?: string) =>
      push(buildMinLengthRule(toParamaterValue(min), code)),
    max: <P extends ParamaterValue<number> | number>(max: P, code?: string) =>
      push(buildMaxLengthRule(toParamaterValue(max), code)),
    pattern: <P extends string>(pattern: P, code?: string) => push(buildPatternRule(pattern, code)),
    email: (code?: string) => push(buildEmailRule(code)),
    equals: <P extends ParamaterValue<string> | string>(value: P, code?: string) =>
      push(buildEqualsRule(toParamaterValue(value), code)),
    notEquals: <P extends ParamaterValue<string> | string>(value: P, code?: string) =>
      push(buildNotEqualsRule(toParamaterValue(value), code)),
    isNumeric: (code?: string) => push(buildIsNumericRule(code)),
    isoDate: (code?: string) => push(buildIsoDateRule(code)),
    oneOf: <P extends ParamaterValue[]>(values: P, code?: string) => push(buildOneOfRule(values, code)),
    notOneOf: <P extends ParamaterValue[]>(values: P, code?: string) => push(buildNotOneOfRule(values, code)),
    includes: <P extends ParamaterValue | string>(value: P, code?: string) =>
      push(buildIncludesRule(toParamaterValue(value), code)),
    notIncludes: <P extends ParamaterValue | string>(value: P, code?: string) =>
      push(buildNotIncludesRule(toParamaterValue(value), code)),
    custom: <T extends Record<string, ParamaterValue>>(name: string, params?: T, code?: string) =>
      // @ts-expect-error - code can be undefined which is handled by the custom() implementation
      push(buildCustomRule(name, params || ({} as T), code)),
    satisfies: <P extends Predicate>(predicate: P, code?: string) => push(buildSatisfiesRule(predicate, code)),
  };
}

function createFluent<TRules extends Rule[], TProps>(rules: TRules, props: TProps): StrFluent<TRules, TProps> {
  const pushRule = <R extends Rule>(rule: R): StrFluent<Push<TRules, R>, TProps> =>
    createFluent([...rules, rule] as Push<TRules, R>, props);

  const setProp = <K extends string, V>(key: K, value: V): StrFluent<TRules, TProps & Record<K, V>> =>
    createFluent(rules, { ...props, [key]: value } as TProps & Record<K, V>);

  return {
    type: SchemaType.STRING,
    rules,
    ...props,

    // — Rule methods —
    min: <P extends ParamaterValue<number> | number>(min: P, code?: string) =>
      pushRule(buildMinLengthRule(toParamaterValue(min), code)),
    max: <P extends ParamaterValue<number> | number>(max: P, code?: string) =>
      pushRule(buildMaxLengthRule(toParamaterValue(max), code)),
    pattern: <P extends string>(pattern: P, code?: string) => pushRule(buildPatternRule(pattern, code)),
    email: (code?: string) => pushRule(buildEmailRule(code)),
    equals: <P extends ParamaterValue<string> | string>(value: P, code?: string) =>
      pushRule(buildEqualsRule(toParamaterValue(value), code)),
    notEquals: <P extends ParamaterValue<string> | string>(value: P, code?: string) =>
      pushRule(buildNotEqualsRule(toParamaterValue(value), code)),
    isNumeric: (code?: string) => pushRule(buildIsNumericRule(code)),
    isoDate: (code?: string) => pushRule(buildIsoDateRule(code)),
    oneOf: <P extends ParamaterValue[]>(values: P, code?: string) => pushRule(buildOneOfRule(values, code)),
    notOneOf: <P extends ParamaterValue[]>(values: P, code?: string) => pushRule(buildNotOneOfRule(values, code)),
    includes: <P extends ParamaterValue | string>(value: P, code?: string) =>
      pushRule(buildIncludesRule(toParamaterValue(value), code)),
    notIncludes: <P extends ParamaterValue | string>(value: P, code?: string) =>
      pushRule(buildNotIncludesRule(toParamaterValue(value), code)),
    custom: <T extends Record<string, ParamaterValue>>(name: string, params?: T, code?: string) =>
      // @ts-expect-error - code can be undefined which is handled by the custom() implementation
      pushRule(buildCustomRule(name, params || ({} as T), code)),

    satisfies: <P extends Predicate>(predicate: P, code?: string) => pushRule(buildSatisfiesRule(predicate, code)),

    // — Conditional rules —
    when: <WRules extends Rule[]>(pred: Predicate, cb: (b: StrRuleBuilder<[]>) => StrRuleBuilder<WRules>) => {
      const result = cb(createRuleBuilder([]));
      const conditionals = result.rules.map((rule) =>
        buildConditionalRule({
          when: pred,
          then: rule as Exclude<Rule, ConditionalRule>,
        })
      ) as WrapConditionals<WRules>;
      return createFluent([...rules, ...conditionals] as [...TRules, ...WrapConditionals<WRules>], props);
    },

    // — Property setters —
    setRequired: <P extends boolean | Predicate>(value: P) => setProp("required", value),
    optional: () => setProp("required", false as false),
    setMutable: <P extends boolean | Predicate>(value: P) => setProp("mutable", value),
    setIncluded: <P extends boolean | Predicate>(value: P) => setProp("included", value),
    setPrivate: <P extends boolean>(value: P) => setProp("private", value),
    setCoerce: <P extends boolean>(value: P) => setProp("coerce", value),
    setTrim: <P extends boolean = true>(value: P = true as P) => setProp("trim", value),
    setBlankAsAbsent: <P extends boolean = true>(value: P = true as P) => setProp("blankAsAbsent", value),
    setDefault: (value: string) => setProp("default", value),
    setUi: <TUI extends JsonRecord>(config: TUI) => setProp("ui", { ...(props as { ui?: JsonRecord }).ui, ...config }),
    setMeta: <M extends SchemaMeta>(meta: M) => setProp("meta", { ...(props as { meta?: SchemaMeta }).meta, ...meta }),
    describe: (description: string) => setProp("meta", { ...(props as { meta?: SchemaMeta }).meta, description }),
  } as StrFluent<TRules, TProps>;
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

/**
 * Create a new string schema fluent builder.
 *
 * Rules accumulate as a typed tuple so each index is fully typed:
 * ```
 * str().min(val(3)).max(ref('otherField'))
 * //   rules: [MinLengthRule<Static<3>>, MaxLengthRule<Reference<'otherField'>>]
 * //   schema.rules[1].max → Reference<'otherField'>
 * ```
 *
 * Property setters accept both static booleans and predicates:
 * ```
 * str().setRequired(true)
 * str().setRequired(eq(val(3), ref('otherField')))
 * ```
 *
 * `when` restricts the callback builder to rule methods only:
 * ```
 * str().when(eq(val(3), ref('otherField')), (b) => b.min(ref('otherField')))
 * ```
 */
// eslint-disable-next-line @typescript-eslint/ban-types
export function string(): StrFluent<[], Record<never, never>> {
  return createFluent([], {} as Record<never, never>);
}
