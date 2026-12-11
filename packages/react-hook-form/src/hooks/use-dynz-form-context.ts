import type { CurrentResource } from "@dynz/form-resources";
import type { ObjectSchema, RulesDependencyMap, SchemaValues } from "dynz";
import { useContext } from "react";
import { type FieldValues, useFormContext } from "react-hook-form";
import { ResourcesContext } from "./resources-context";

/** The resources `useDynzForm` returns (and `DynzFormProvider` provides). */
export type DynzFormResources = {
  /** Every enabled resource instance, by path (`$.vehicle`, `$.drivers.[0].vehicle`). */
  resources: Record<string, CurrentResource>;
};

export function useDynzFormContext<T extends ObjectSchema<never>, TFieldValues extends FieldValues>() {
  const context = useFormContext<
    TFieldValues,
    { schema: T; dependencies: RulesDependencyMap; name?: string | undefined; now?: Date | undefined },
    SchemaValues<T>
  >();

  const schema = context.control._options.context?.schema;
  const dependencies = context.control._options.context?.dependencies;

  if (schema === undefined) {
    throw new Error("No schema found. Are you sure you setup your form with dynz?");
  }

  if (dependencies === undefined) {
    throw new Error("No dependencies map found. Are you sure you setup your form with dynz?");
  }

  const getDependencies = (name: string) => {
    const deps = dependencies.reverse[`$.${name}`];
    return deps ? [...deps].map((v) => v.slice(2)) : undefined;
  };

  const { resources } = useContext(ResourcesContext);

  return {
    ...context,
    resources,
    schema: schema,
    name: context.control._options.context?.name,
    /** The current time for `now()` and `age()`: `schemaOptions.now`, or the clock when not set. */
    now: context.control._options.context?.now,
    getDependencies: getDependencies,
  };
}
