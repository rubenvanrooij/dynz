import { resolveProperty } from "../conditions";
import type { Reference } from "../reference";
import type { ResourceReference } from "../resource";
import type { ResolveContext, Schema, SchemaType, ValueType } from "../types";
import { coerce, coerceSchema, ensureAbsolutePath, getNested, pathSegments } from "../utils";
import { coerceDateItems } from "../utils/coerce-date-items";
import { isArray, isObject, validateShallowType, validateType } from "../validate/validate-type";
import type { Predicate } from "./predicate-types";
import { PREDICATES } from "./predicates";
import type { Transformer } from "./transformer-types";
import { TRANSFORMERS } from "./transformers";
import type { ParamaterValue } from "./types";

export function unpackRef<T extends SchemaType = SchemaType>(
  ref: Reference,
  path: string,
  context: ResolveContext,
  ...expected: T[]
): ValueType<T> | undefined {
  const absolutePath = ensureAbsolutePath(ref.path, path);

  // getNested returns null when the path cannot be resolved — this happens when
  // navigating through a discriminated union whose discriminator value does not
  // match any member (e.g. the field is empty or the current value is an excluded
  // member). Treat this as "not accessible" → behave as if not included.
  const ret = getNested(absolutePath, context.schema, context.values);

  if (ret === null) {
    return undefined;
  }

  const { schema, value } = ret;

  // only return when the schema is actually included; resolved with this context so
  // resource references in `included` see the same resources
  if (!resolveProperty("included", absolutePath, true, context)) {
    return undefined;
  }

  if (schema.type === "expression") {
    return resolve(schema.value, absolutePath, context) as ValueType<T>;
  }

  if (expected.length > 0) {
    for (const expect of expected) {
      if (schema.type !== expect) {
        continue;
      }

      const val = coerce(expect, value);

      if (validateShallowType(expect, val)) {
        return val;
      }
    }
  } else {
    const coerced = coerceSchema(schema, value);
    // Date items of an array(date()) are read as dates, so `in` / `nin` compare them by instant.
    const val = isArray(coerced) ? coerceDateItems(schema, coerced) : coerced;

    if (validateType(schema, val, path, context)) {
      // TODO: fix with function overloading
      return val as ValueType<T>;
    }
  }

  return undefined;
}

/**
 * Resolves a resource reference (`vehicle.outcome`, `vehicle.data.make`) from `path`.
 *
 * The resource is looked up in `context.resources` by walking up from `path`, longest
 * prefix first: from `$.drivers.[2].plate`, `vehicle` is tried as
 * `$.drivers.[2].plate.vehicle`, `$.drivers.[2].vehicle`, `$.drivers.vehicle` and
 * `$.vehicle`. The nearest one wins. The rest of the reference is read from its state.
 *
 * Paths are compared by their segments, so `path` and the keys of `context.resources` may
 * write array items differently (`.[2]`, `[2]` or `.2`).
 *
 * @returns `undefined` when no resource is found or the addressed part does not exist
 */
export function unpackResourceRef(
  ref: ResourceReference,
  path: string,
  context: ResolveContext
): ValueType | undefined {
  const [name, ...field] = ref.path.split(".");
  const segments = pathSegments(path);
  const states = Object.entries(context.resources ?? {}).map(([resourcePath, state]) => ({
    path: pathSegments(resourcePath).join("."),
    state,
  }));

  const state = segments
    .map((_, index) => [...segments.slice(0, segments.length - index), name].join("."))
    .map((resourcePath) => states.find((candidate) => candidate.path === resourcePath)?.state)
    .find((state) => state !== undefined);

  return field.reduce<unknown>((acc, cur) => (isObject(acc) ? acc[cur] : undefined), state) as ValueType | undefined;
}

export function resolveExpected<T extends SchemaType = SchemaType>(
  input: ParamaterValue,
  path: string,
  context: ResolveContext,
  ...expected: T[]
): ValueType<T> | undefined {
  const value = resolve(input, path, context);

  if (expected.length > 0) {
    for (const expect of expected) {
      const val = coerce(expect, value);

      if (validateShallowType(expect, val)) {
        return val;
      }
    }

    return undefined;
  }

  return value as ValueType<T> | undefined;
}

export function resolve<TParam extends ParamaterValue, TPath extends string, TSchema extends Schema, TValue>(
  input: TParam,
  path: TPath,
  context: ResolveContext<TSchema, TValue>
): ValueType | undefined {
  if (input === undefined) {
    return undefined;
  }

  if (input.type === "_dref") {
    return unpackRef(input, path, context);
  }

  if (input.type === "st") {
    return input.value;
  }

  if (input.type === "_rref") {
    return unpackResourceRef(input, path, context);
  }

  return resolveFunction(input, path, context);
}

export function resolvePredicate(input: Predicate, path: string, context: ResolveContext): boolean | undefined {
  const result = resolveFunction(input, path, context);

  if (typeof result === "boolean") {
    return result;
  }

  return undefined;
}

const FUNCTIONS = {
  ...TRANSFORMERS,
  ...PREDICATES,
} as const;

export function resolveFunction(
  input: Predicate | Transformer,
  path: string,
  context: ResolveContext
): ValueType | undefined {
  switch (input.type) {
    case "or":
    case "and":
      return FUNCTIONS[input.type](input.predicates.map((predicate) => resolvePredicate(predicate, path, context)));
    // left <> right predicates
    case "eq":
    case "neq":
    case "in":
    case "nin":
    case "gt":
    case "gte":
    case "lt":
    case "lte":
      return FUNCTIONS[input.type](resolve(input.left, path, context), resolve(input.right, path, context));
    case "matches":
      return FUNCTIONS[input.type](resolve(input.left, path, context), resolve(input.right, path, context));
    // expects array of input values
    case "sum":
    case "sub":
    case "divide":
    case "multiply":
    case "min":
    case "max": {
      const resolved = Array.isArray(input.value)
        ? input.value.map((val) => resolve(val, path, context))
        : resolve(input.value, path, context);
      return FUNCTIONS[input.type](Array.isArray(resolved) ? resolved : [resolved]);
    }
    case "pluck":
      return FUNCTIONS[input.type](resolve(input.array, path, context), input.property);
    // calendar functions with a static unit
    case "same_calendar":
    case "date_diff":
      return FUNCTIONS[input.type](resolve(input.left, path, context), resolve(input.right, path, context), input.unit);
    case "date_add":
      return FUNCTIONS[input.type](
        resolve(input.value, path, context),
        resolve(input.amount, path, context),
        input.unit
      );
    case "start_of":
    case "end_of":
      return FUNCTIONS[input.type](resolve(input.value, path, context), input.unit);
    case "is_boundary_day":
      return FUNCTIONS[input.type](resolve(input.value, path, context), input.edge, input.unit);
    // functions of the current time: validate's `now`, or the clock outside validate
    case "age":
      return FUNCTIONS[input.type](resolve(input.value, path, context), context.now);
    case "now":
      return FUNCTIONS[input.type](context.now);
    // expects single input value
    case "lookup":
      return FUNCTIONS[input.type](resolve(input.value, path, context), resolve(input.lookup, path, context));
    default:
      return FUNCTIONS[input.type](resolve(input.value, path, context));
  }
}
