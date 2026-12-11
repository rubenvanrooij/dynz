import type { ParamaterValue, Predicate } from "../../functions";
import type { Resource } from "../../resource";
import {
  buildConditionalRule,
  buildMaxEntriesRule,
  buildMinEntriesRule,
  buildSatisfiesRule,
  type ConditionalRule,
  type MaxEntriesRule,
  type MinEntriesRule,
  type Rule,
  type SatisfiesRule,
} from "../../rules";
import type { JsonRecord, SchemaMeta, SchemaValuesInternal, Serialized } from "../../types";
import { type Schema, SchemaType } from "../../types";
import { serializeDates } from "../../utils/serialize-dates";
import { type ToParam, toParamaterValue } from "../shared";

/**
 * The value type for an object's own `.setDefault(...)`: a partial map over its
 * fields, not a requirement to specify every one. A field with its own default is
 * already optional here (see `HasDefault`/`IsMandatory`) — `.setDefault({})` is a
 * valid, common pattern for "materialize the object so its fields' own defaults can
 * run," and any field this default does mention still only supplies that field's
 * value, nothing more.
 */
type ObjectDefaultValue<TFields extends Record<string, Schema>> = Partial<{
  [K in keyof TFields]: SchemaValuesInternal<TFields[K]>;
}>;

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

export type ObjectRuleBuilder<TFields extends Record<string, Schema>, TRules extends Rule[]> = {
  readonly type: typeof SchemaType.OBJECT;
  readonly fields: TFields;
  readonly rules: TRules;

  minEntries: <P extends ParamaterValue<number>>(
    min: P,
    code?: string
  ) => ObjectRuleBuilder<TFields, Push<TRules, MinEntriesRule<P>>>;
  maxEntries: <P extends ParamaterValue<number>>(
    max: P,
    code?: string
  ) => ObjectRuleBuilder<TFields, Push<TRules, MaxEntriesRule<P>>>;
  satisfies: <P extends Predicate>(
    predicate: P,
    code?: string
  ) => ObjectRuleBuilder<TFields, Push<TRules, SatisfiesRule<P>>>;
};

// ---------------------------------------------------------------------------
// Full fluent builder
//
// TFields — the fields map type (carried so the schema data stays complete)
// TRules  — the accumulated rules as a precise tuple (index-accessible)
// TProps  — the schema property bag (required, mutable, …)
// ---------------------------------------------------------------------------

export type ObjectFluent<TFields extends Record<string, Schema>, TRules extends Rule[], TProps> = {
  readonly type: typeof SchemaType.OBJECT;
  /** Schema definitions for each object field */
  readonly fields: TFields;
  /** Accumulated validation rules for this object */
  readonly rules: TRules;
} & TProps & {
    // — Rule methods —
    /** Sets minimum number of entries (for dynamic objects). @param min - Minimum entry count. @param code - Optional error code */
    minEntries: <P extends ParamaterValue<number> | number>(
      min: P,
      code?: string
    ) => ObjectFluent<TFields, Push<TRules, MinEntriesRule<ToParam<P>>>, TProps>;
    /** Sets maximum number of entries (for dynamic objects). @param max - Maximum entry count. @param code - Optional error code */
    maxEntries: <P extends ParamaterValue<number> | number>(
      max: P,
      code?: string
    ) => ObjectFluent<TFields, Push<TRules, MaxEntriesRule<ToParam<P>>>, TProps>;

    /** Validates that a predicate holds (fails when it evaluates to false). @param predicate - Condition that must hold. @param code - Optional error code */
    satisfies: <P extends Predicate>(
      predicate: P,
      code?: string
    ) => ObjectFluent<TFields, Push<TRules, SatisfiesRule<P>>, TProps>;
    // — Conditional rules —
    /** Applies rules conditionally based on a predicate. @param pred - Condition to evaluate. @param cb - Builder callback for conditional rules */
    when: <WRules extends Rule[]>(
      pred: Predicate,
      cb: (b: ObjectRuleBuilder<TFields, []>) => ObjectRuleBuilder<TFields, WRules>
    ) => ObjectFluent<TFields, [...TRules, ...WrapConditionals<WRules>], TProps>;

    // — Property setters —
    /** Marks field as required or conditionally required. @param value - Boolean or predicate */
    setRequired: <P extends boolean | Predicate>(value: P) => ObjectFluent<TFields, TRules, TProps & { required: P }>;
    /** Marks field as optional (shorthand for setRequired(false)) */
    optional: () => ObjectFluent<TFields, TRules, TProps & { required: false }>;
    /** Controls if field can be modified after creation. @param value - Boolean or predicate */
    setMutable: <P extends boolean | Predicate>(value: P) => ObjectFluent<TFields, TRules, TProps & { mutable: P }>;
    /** Controls if field is included in output. @param value - Boolean or predicate */
    setIncluded: <P extends boolean | Predicate>(value: P) => ObjectFluent<TFields, TRules, TProps & { included: P }>;
    /** Marks field as private (masked in output). @param value - Boolean flag */
    setPrivate: <P extends boolean>(value: P) => ObjectFluent<TFields, TRules, TProps & { private: P }>;
    /**
     * Declares the resources available inside the object, by name. Read them with
     * `resourceRef("<name>.outcome")` or `resourceRef("<name>.data.<path>")`.
     * @param resources - Resources created with `resource(...)`
     */
    setResources: <R extends Record<string, Resource>>(
      resources: R
    ) => ObjectFluent<TFields, TRules, TProps & { resources: R }>;
    /**
     * Sets a default value used whenever the object is left empty. Continues through
     * completely normal validation afterward — every field's own default (if it has
     * one) still gets applied independently for whatever this default doesn't
     * specify, exactly as it would for a genuinely-submitted partial object.
     * `.setDefault({})` is a valid, common pattern for "materialize the object so its
     * fields' own defaults can run."
     *
     * @param value - Default value; may specify any subset of fields.
     */
    setDefault: <V extends ObjectDefaultValue<TFields>>(
      value: V
    ) => ObjectFluent<TFields, TRules, TProps & { default: Serialized<V> }>;
    /** Attaches UI metadata for form rendering. @param config - UI configuration object */
    setUi: <TUI extends JsonRecord>(config: TUI) => ObjectFluent<TFields, TRules, TProps & { ui: TUI }>;
    setMeta: <M extends SchemaMeta>(meta: M) => ObjectFluent<TFields, TRules, TProps & { meta: M }>;
    describe: (description: string) => ObjectFluent<TFields, TRules, TProps & { meta: SchemaMeta }>;
  };

// ---------------------------------------------------------------------------
// Runtime factories
// ---------------------------------------------------------------------------

function createRuleBuilder<TFields extends Record<string, Schema>, TRules extends Rule[]>(
  fields: TFields,
  rules: TRules
): ObjectRuleBuilder<TFields, TRules> {
  const push = <R extends Rule>(rule: R): ObjectRuleBuilder<TFields, Push<TRules, R>> =>
    createRuleBuilder(fields, [...rules, rule] as Push<TRules, R>);

  return {
    type: SchemaType.OBJECT,
    fields,
    rules,
    minEntries: <P extends ParamaterValue<number>>(min: P, code?: string) => push(buildMinEntriesRule(min, code)),
    maxEntries: <P extends ParamaterValue<number>>(max: P, code?: string) => push(buildMaxEntriesRule(max, code)),
    satisfies: <P extends Predicate>(predicate: P, code?: string) => push(buildSatisfiesRule(predicate, code)),
  };
}

function createFluent<TFields extends Record<string, Schema>, TRules extends Rule[], TProps>(
  fields: TFields,
  rules: TRules,
  props: TProps
): ObjectFluent<TFields, TRules, TProps> {
  const pushRule = <R extends Rule>(rule: R): ObjectFluent<TFields, Push<TRules, R>, TProps> =>
    createFluent(fields, [...rules, rule] as Push<TRules, R>, props);

  const setProp = <K extends string, V>(key: K, value: V): ObjectFluent<TFields, TRules, TProps & Record<K, V>> =>
    createFluent(fields, rules, { ...props, [key]: value } as TProps & Record<K, V>);

  return {
    type: SchemaType.OBJECT,
    fields,
    rules,
    ...props,

    // — Rule methods —
    minEntries: <P extends ParamaterValue<number> | number>(min: P, code?: string) =>
      pushRule(buildMinEntriesRule(toParamaterValue(min), code)),
    maxEntries: <P extends ParamaterValue<number> | number>(max: P, code?: string) =>
      pushRule(buildMaxEntriesRule(toParamaterValue(max), code)),

    satisfies: <P extends Predicate>(predicate: P, code?: string) => pushRule(buildSatisfiesRule(predicate, code)),

    // — Conditional rules —
    when: <WRules extends Rule[]>(
      pred: Predicate,
      cb: (b: ObjectRuleBuilder<TFields, []>) => ObjectRuleBuilder<TFields, WRules>
    ) => {
      const result = cb(createRuleBuilder(fields, []));
      const conditionals = result.rules.map((rule) =>
        buildConditionalRule({
          when: pred,
          then: rule as Exclude<Rule, ConditionalRule>,
        })
      ) as WrapConditionals<WRules>;
      return createFluent(fields, [...rules, ...conditionals] as [...TRules, ...WrapConditionals<WRules>], props);
    },

    // — Property setters —
    setRequired: <P extends boolean | Predicate>(value: P) => setProp("required", value),
    optional: () => setProp("required", false as false),
    setMutable: <P extends boolean | Predicate>(value: P) => setProp("mutable", value),
    setIncluded: <P extends boolean | Predicate>(value: P) => setProp("included", value),
    setPrivate: <P extends boolean>(value: P) => setProp("private", value),
    setResources: <R extends Record<string, Resource>>(resources: R) => setProp("resources", resources),
    setDefault: <V extends ObjectDefaultValue<TFields>>(value: V) => setProp("default", serializeDates(value)),
    setUi: <TUI extends JsonRecord>(config: TUI) => setProp("ui", { ...(props as { ui?: JsonRecord }).ui, ...config }),
    setMeta: <M extends SchemaMeta>(meta: M) => setProp("meta", { ...(props as { meta?: SchemaMeta }).meta, ...meta }),
    describe: (description: string) => setProp("meta", { ...(props as { meta?: SchemaMeta }).meta, description }),
  } as ObjectFluent<TFields, TRules, TProps>;
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

export function object<const TFields extends Record<string, Schema>>(
  fields: TFields
): ObjectFluent<TFields, [], Record<never, never>> {
  return createFluent(fields, [], {} as Record<never, never>);
}
