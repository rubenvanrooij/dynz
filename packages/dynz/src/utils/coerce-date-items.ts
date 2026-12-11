import { type Schema, SchemaType } from "../types";
import { coerceSchema } from "./coerce";

/**
 * The items of an array value as its item schema reads them, so they can be compared with a
 * static value. Only `date` items change: an RFC 3339 string becomes a `Date` (see {@link coerceSchema}).
 * Other items, and values of a non-array schema, are returned unchanged.
 *
 * Internal: deliberately not re-exported from `utils/index.ts`.
 */
export function coerceDateItems(schema: Schema, value: unknown[]): unknown[] {
  if (schema.type !== SchemaType.ARRAY || schema.schema.type !== SchemaType.DATE) {
    return value;
  }

  const itemSchema = schema.schema;
  return value.map((item) => coerceSchema(itemSchema, item));
}
