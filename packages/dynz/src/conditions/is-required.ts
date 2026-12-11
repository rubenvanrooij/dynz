import type { ResourceStates } from "../resource";
import type { Schema } from "../types";
import { resolveProperty } from "./resolve-property";

/**
 * Resolves whether a given path is required in a schema for a given value
 *
 * @param schema
 * @param path
 * @param values
 * @param resources - States of the looked-up resources, for `resourceRef`s in `required`
 * @param now - The current time for `now()` and `age()`; the clock when not given
 * @returns boolean value whether the path is required
 */
export function isRequired<T extends Schema>(
  rootSchema: T,
  path: string,
  values: unknown,
  resources?: ResourceStates,
  now?: Date
): boolean {
  return resolveProperty("required", path, true, {
    schema: rootSchema,
    values,
    resources,
    now,
  });
}
