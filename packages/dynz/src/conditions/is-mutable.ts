import type { ResourceStates } from "../resource";
import type { Schema } from "../types";
import { resolveProperty } from "./resolve-property";

/**
 * Resolves whether a given path is mutable in a schema for a given value
 *
 * @param resources - States of the looked-up resources, for `resourceRef`s in `mutable`
 * @param now - The current time for `now()` and `age()`; the clock when not given
 */
export function isMutable<T extends Schema>(
  rootSchema: T,
  path: string,
  values: unknown,
  resources?: ResourceStates,
  now?: Date
): boolean {
  return resolveProperty("mutable", path, true, {
    schema: rootSchema,
    values,
    resources,
    now,
  });
}
