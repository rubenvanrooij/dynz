import type { BoundaryUnit, ParamaterValue, Predicate } from "../../functions";
import {
  type AfterRule,
  type BeforeRule,
  type BoundaryDayRule,
  buildAfterRule,
  buildBeforeRule,
  buildBoundaryDayRule,
  buildConditionalRule,
  buildEqualsRule,
  buildMaxDateRule,
  buildMinDateRule,
  buildNotEqualsRule,
  buildSameCalendarRule,
  buildSatisfiesRule,
  type ConditionalRule,
  type EqualsRule,
  type MaxDateRule,
  type MinDateRule,
  type NotEqualsRule,
  type Rule,
  type SameCalendarRule,
  type SatisfiesRule,
} from "../../rules";
import type { JsonRecord, SchemaMeta } from "../../types";
import { SchemaType } from "../../types";
import type { DateUnit } from "../../utils/date-utils";
import { toWireDates } from "../../utils/wire-dates";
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

export type DateRuleBuilder<TRules extends Rule[]> = {
  readonly type: typeof SchemaType.DATE;
  readonly rules: TRules;

  after: <P extends ParamaterValue<Date>>(date: P, code?: string) => DateRuleBuilder<Push<TRules, AfterRule<P>>>;
  before: <P extends ParamaterValue<Date>>(date: P, code?: string) => DateRuleBuilder<Push<TRules, BeforeRule<P>>>;
  min: <P extends ParamaterValue<Date>>(date: P, code?: string) => DateRuleBuilder<Push<TRules, MinDateRule<P>>>;
  equals: <P extends ParamaterValue<Date>>(date: P, code?: string) => DateRuleBuilder<Push<TRules, EqualsRule<P>>>;
  notEquals: <P extends ParamaterValue<Date>>(
    date: P,
    code?: string
  ) => DateRuleBuilder<Push<TRules, NotEqualsRule<P>>>;
  max: <P extends ParamaterValue<Date>>(date: P, code?: string) => DateRuleBuilder<Push<TRules, MaxDateRule<P>>>;
  sameCalendar: <P extends ParamaterValue<Date>, U extends DateUnit>(
    date: P,
    unit: U,
    code?: string
  ) => DateRuleBuilder<Push<TRules, SameCalendarRule<P, U>>>;
  firstDayOf: <U extends BoundaryUnit>(
    unit: U,
    code?: string
  ) => DateRuleBuilder<Push<TRules, BoundaryDayRule<"first", U>>>;
  lastDayOf: <U extends BoundaryUnit>(
    unit: U,
    code?: string
  ) => DateRuleBuilder<Push<TRules, BoundaryDayRule<"last", U>>>;
  satisfies: <P extends Predicate>(predicate: P, code?: string) => DateRuleBuilder<Push<TRules, SatisfiesRule<P>>>;
};

// ---------------------------------------------------------------------------
// Full fluent builder
//
// TRules  — the accumulated rules as a precise tuple (index-accessible)
// TProps  — the schema property bag (required, mutable, coerce, …)
// ---------------------------------------------------------------------------

export type DateFluent<TRules extends Rule[], TProps> = {
  readonly type: typeof SchemaType.DATE;
  /** Accumulated validation rules for this date */
  readonly rules: TRules;
} & TProps & {
    // — Rule methods —
    /** Validates date is strictly after a given date (exclusive). @param date - Boundary date. @param code - Optional error code */
    after: <P extends ParamaterValue<Date> | Date>(
      date: P,
      code?: string
    ) => DateFluent<Push<TRules, AfterRule<ToParam<P>>>, TProps>;
    /** Validates date is strictly before a given date (exclusive). @param date - Boundary date. @param code - Optional error code */
    before: <P extends ParamaterValue<Date> | Date>(
      date: P,
      code?: string
    ) => DateFluent<Push<TRules, BeforeRule<ToParam<P>>>, TProps>;
    /** Validates date is on or after a given date (inclusive). @param date - Minimum date. @param code - Optional error code */
    min: <P extends ParamaterValue<Date> | Date>(
      date: P,
      code?: string
    ) => DateFluent<Push<TRules, MinDateRule<ToParam<P>>>, TProps>;
    /** Validates date is the same instant as a given date. @param date - Expected date. @param code - Optional error code */
    equals: <P extends ParamaterValue<Date> | Date>(
      date: P,
      code?: string
    ) => DateFluent<Push<TRules, EqualsRule<ToParam<P>>>, TProps>;
    /** Validates date is not the same instant as a given date. @param date - Excluded date. @param code - Optional error code */
    notEquals: <P extends ParamaterValue<Date> | Date>(
      date: P,
      code?: string
    ) => DateFluent<Push<TRules, NotEqualsRule<ToParam<P>>>, TProps>;
    /** Validates date is on or before a given date (inclusive). @param date - Maximum date. @param code - Optional error code */
    max: <P extends ParamaterValue<Date> | Date>(
      date: P,
      code?: string
    ) => DateFluent<Push<TRules, MaxDateRule<ToParam<P>>>, TProps>;
    /** Validates date is in the same calendar day, month or year (UTC) as another date. @param date - Date to compare with. @param unit - Calendar unit. @param code - Optional error code */
    sameCalendar: <P extends ParamaterValue<Date> | Date, U extends DateUnit>(
      date: P,
      unit: U,
      code?: string
    ) => DateFluent<Push<TRules, SameCalendarRule<ToParam<P>, U>>, TProps>;
    /** Validates date is the first day of its month or year (UTC). @param unit - 'month' or 'year'. @param code - Optional error code */
    firstDayOf: <U extends BoundaryUnit>(
      unit: U,
      code?: string
    ) => DateFluent<Push<TRules, BoundaryDayRule<"first", U>>, TProps>;
    /** Validates date is the last day of its month or year (UTC). @param unit - 'month' or 'year'. @param code - Optional error code */
    lastDayOf: <U extends BoundaryUnit>(
      unit: U,
      code?: string
    ) => DateFluent<Push<TRules, BoundaryDayRule<"last", U>>, TProps>;

    /** Validates that a predicate holds (fails when it evaluates to false). @param predicate - Condition that must hold. @param code - Optional error code */
    satisfies: <P extends Predicate>(predicate: P, code?: string) => DateFluent<Push<TRules, SatisfiesRule<P>>, TProps>;

    // — Conditional rules —
    /** Applies rules conditionally based on a predicate. @param pred - Condition to evaluate. @param cb - Builder callback for conditional rules */
    when: <WRules extends Rule[]>(
      pred: Predicate,
      cb: (b: DateRuleBuilder<[]>) => DateRuleBuilder<WRules>
    ) => DateFluent<[...TRules, ...WrapConditionals<WRules>], TProps>;

    // — Property setters —
    /** Marks field as required or conditionally required. @param value - Boolean or predicate */
    setRequired: <P extends boolean | Predicate>(value: P) => DateFluent<TRules, TProps & { required: P }>;
    /** Marks field as optional (shorthand for setRequired(false)) */
    optional: () => DateFluent<TRules, TProps & { required: false }>;
    /** Controls if field can be modified after creation. @param value - Boolean or predicate */
    setMutable: <P extends boolean | Predicate>(value: P) => DateFluent<TRules, TProps & { mutable: P }>;
    /** Controls if field is included in output. @param value - Boolean or predicate */
    setIncluded: <P extends boolean | Predicate>(value: P) => DateFluent<TRules, TProps & { included: P }>;
    /** Marks field as private (masked in output). @param value - Boolean flag */
    setPrivate: <P extends boolean>(value: P) => DateFluent<TRules, TProps & { private: P }>;
    /** Enables automatic type coercion (e.g., string to Date). @param value - Boolean flag */
    setCoerce: <P extends boolean>(value: P) => DateFluent<TRules, TProps & { coerce: P }>;
    /**
     * Sets a default value used whenever the field is left empty.
     *
     * The default satisfies `required`, is validated against the field's own rules just
     * like a supplied value would be, and appears in the validated output. A `ref()` to
     * this field from elsewhere in the schema resolves to the default too, when the
     * field itself is empty — including once this schema has been through
     * `serialize()` and `JSON.parse()`, at which point the default is an ISO string; it
     * is coerced back into a `Date` wherever it's used.
     *
     * @param value - Default Date value
     */
    setDefault: (value: Date) => DateFluent<TRules, TProps & { default: Date }>;
    /** Attaches UI metadata for form rendering. @param config - UI configuration object */
    setUi: <TUI extends JsonRecord>(config: TUI) => DateFluent<TRules, TProps & { ui: TUI }>;
    setMeta: <M extends SchemaMeta>(meta: M) => DateFluent<TRules, TProps & { meta: M }>;
    describe: (description: string) => DateFluent<TRules, TProps & { meta: SchemaMeta }>;
  };

// ---------------------------------------------------------------------------
// Runtime factories
// ---------------------------------------------------------------------------

function createRuleBuilder<TRules extends Rule[]>(rules: TRules): DateRuleBuilder<TRules> {
  const push = <R extends Rule>(rule: R): DateRuleBuilder<Push<TRules, R>> =>
    createRuleBuilder([...rules, rule] as Push<TRules, R>);

  return {
    type: SchemaType.DATE,
    rules,
    after: <P extends ParamaterValue<Date>>(date: P, code?: string) => push(buildAfterRule(date, code)),
    before: <P extends ParamaterValue<Date>>(date: P, code?: string) => push(buildBeforeRule(date, code)),
    min: <P extends ParamaterValue<Date>>(date: P, code?: string) => push(buildMinDateRule(date, code)),
    equals: <P extends ParamaterValue<Date>>(date: P, code?: string) => push(buildEqualsRule(date, code)),
    notEquals: <P extends ParamaterValue<Date>>(date: P, code?: string) => push(buildNotEqualsRule(date, code)),
    max: <P extends ParamaterValue<Date>>(date: P, code?: string) => push(buildMaxDateRule(date, code)),
    sameCalendar: <P extends ParamaterValue<Date>, U extends DateUnit>(date: P, unit: U, code?: string) =>
      push(buildSameCalendarRule(date, unit, code)),
    firstDayOf: <U extends BoundaryUnit>(unit: U, code?: string) => push(buildBoundaryDayRule("first", unit, code)),
    lastDayOf: <U extends BoundaryUnit>(unit: U, code?: string) => push(buildBoundaryDayRule("last", unit, code)),
    satisfies: <P extends Predicate>(predicate: P, code?: string) => push(buildSatisfiesRule(predicate, code)),
  };
}

function createFluent<TRules extends Rule[], TProps>(rules: TRules, props: TProps): DateFluent<TRules, TProps> {
  const pushRule = <R extends Rule>(rule: R): DateFluent<Push<TRules, R>, TProps> =>
    createFluent([...rules, rule] as Push<TRules, R>, props);

  const setProp = <K extends string, V>(key: K, value: V): DateFluent<TRules, TProps & Record<K, V>> =>
    createFluent(rules, { ...props, [key]: value } as TProps & Record<K, V>);

  return {
    type: SchemaType.DATE,
    rules,
    ...props,

    // — Rule methods —
    after: <P extends ParamaterValue<Date> | Date>(date: P, code?: string) =>
      pushRule(buildAfterRule(toParamaterValue(date), code)),
    before: <P extends ParamaterValue<Date> | Date>(date: P, code?: string) =>
      pushRule(buildBeforeRule(toParamaterValue(date), code)),
    min: <P extends ParamaterValue<Date> | Date>(date: P, code?: string) =>
      pushRule(buildMinDateRule(toParamaterValue(date), code)),
    equals: <P extends ParamaterValue<Date> | Date>(date: P, code?: string) =>
      pushRule(buildEqualsRule(toParamaterValue(date), code)),
    notEquals: <P extends ParamaterValue<Date> | Date>(date: P, code?: string) =>
      pushRule(buildNotEqualsRule(toParamaterValue(date), code)),
    max: <P extends ParamaterValue<Date> | Date>(date: P, code?: string) =>
      pushRule(buildMaxDateRule(toParamaterValue(date), code)),
    sameCalendar: <P extends ParamaterValue<Date> | Date, U extends DateUnit>(date: P, unit: U, code?: string) =>
      pushRule(buildSameCalendarRule(toParamaterValue(date), unit, code)),
    firstDayOf: <U extends BoundaryUnit>(unit: U, code?: string) => pushRule(buildBoundaryDayRule("first", unit, code)),
    lastDayOf: <U extends BoundaryUnit>(unit: U, code?: string) => pushRule(buildBoundaryDayRule("last", unit, code)),

    satisfies: <P extends Predicate>(predicate: P, code?: string) => pushRule(buildSatisfiesRule(predicate, code)),

    // — Conditional rules —
    when: <WRules extends Rule[]>(pred: Predicate, cb: (b: DateRuleBuilder<[]>) => DateRuleBuilder<WRules>) => {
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
    setDefault: (value: Date) => setProp("default", toWireDates(value)),
    setUi: <TUI extends JsonRecord>(config: TUI) => setProp("ui", { ...(props as { ui?: JsonRecord }).ui, ...config }),
    setMeta: <M extends SchemaMeta>(meta: M) => setProp("meta", { ...(props as { meta?: SchemaMeta }).meta, ...meta }),
    describe: (description: string) => setProp("meta", { ...(props as { meta?: SchemaMeta }).meta, description }),
  } as DateFluent<TRules, TProps>;
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

export function date(): DateFluent<[], Record<never, never>> {
  return createFluent([], {} as Record<never, never>);
}
