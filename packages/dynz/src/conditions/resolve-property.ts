import { type Predicate, resolvePredicate } from "../functions";
import type { ResolveContext, Schema } from "../types";
import { getNested } from "../utils";

export function resolveProperty<T extends Schema>(
  property: "required" | "mutable" | "included",
  path: string,
  defaultValue: boolean,
  context: ResolveContext<T>
) {
  if (!path.startsWith("$")) {
    throw new Error("resolveProperty must be called with an absolute path");
  }

  const segments = path.split(/[.[\]]/).filter(Boolean);

  // Check every node from the root (at "$") down to the field itself, each with its own path,
  // so a relative reference in a predicate resolves against that node's parent.
  // `included` and `mutable` are inherited: a field in an excluded or fixed object is excluded or
  // fixed too. `required` is not: a required field in an optional object is required whenever
  // that object is present (when it's absent, its fields aren't validated at all). The ancestors
  // are still walked for `required`, so a path that can't be reached stays not required.
  for (let i = 1; i <= segments.length; i++) {
    const currentPath = segments.slice(0, i).join(".");
    const nested = getNested(currentPath, context.schema, context.values);

    // getNested returns null when the path cannot be resolved — this happens when
    // navigating through a discriminated union whose discriminator value does not
    // match any member (e.g. the field is empty or the current value is an excluded
    // member). Treat this as "not accessible" → behave as if not included.
    if (nested === null) {
      return false;
    }

    if (property === "required" && i < segments.length) {
      continue;
    }

    const ret = _resolveProperty(nested.schema, property, currentPath, defaultValue, context);

    if (ret === false) {
      return false;
    }
  }

  return true;
}

/**
 * Resolves one of the following properties: required, mutable, included on a
 * schema
 */
export function _resolveProperty<T extends Schema>(
  schema: T,
  property: "required" | "mutable" | "included",
  path: string,
  defaultValue: boolean,
  context: ResolveContext
): boolean {
  const prop = schema[property];

  if (prop === undefined) {
    return defaultValue;
  }

  if (typeof prop === "boolean") {
    return prop;
  }

  const resolved = resolvePredicate(prop as Predicate, path, context);

  if (resolved === undefined) {
    return defaultValue;
  }

  return resolved;
}
