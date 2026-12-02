import type { ValueType } from "..";

export const REFERENCE_TYPE = "_dref" as const;

export type Reference<T extends string = string> = {
  readonly type: typeof REFERENCE_TYPE;
  readonly path: T;
};

export function isReference(value: unknown): value is Reference {
  return (
    typeof value === "object" && value !== null && "type" in value && value.type === REFERENCE_TYPE && "path" in value
  );
}

/**
 * Describes either a value or a reference.
 */
export type ValueOrReference<T extends ValueType = ValueType> = T | Reference;

/**
 * Creates a reference to another field's value in the schema.
 *
 * References allow you to dynamically access values from other fields
 * during validation. Paths use dot notation and are resolved in one of two ways:
 *
 * - **Relative** (no leading `$`): resolved against the parent of the field that
 *   contains the reference, so `ref('x')` is the sibling field `x`. Inside a nested
 *   object that is a field of the same object; inside an array item it is a field of
 *   the same item.
 * - **Absolute** (starts with `$`): resolved from the root of the schema, so
 *   `ref('$.x')` is the top-level field `x`, wherever the reference is used.
 *
 * For top-level fields both forms point to the same field.
 *
 * References can be used in:
 * - **Rules**: `min(ref('otherField'))`
 * - **Predicates**: `eq(ref('status'), v('active'))`
 * - **Transformers**: `sum(ref('price'), ref('tax'))`
 *
 * @category Helper
 * @param path - A dot-notation path, relative to the referencing field's parent, or absolute when it starts with `$`
 * @returns A Reference to the field's value
 *
 * @example
 * // Reference a sibling field: confirmPassword must equal password
 * object({
 *   password: string(),
 *   confirmPassword: string().equals(ref('password')),
 * })
 *
 * @example
 * // Inside a nested object, a relative path stays in that object:
 * // ref('country') in `$.address.zipCode` resolves to `$.address.country`
 * object({
 *   address: object({
 *     country: string(),
 *     zipCode: string().setRequired(eq(ref('country'), 'NL')),
 *   }),
 * })
 *
 * @example
 * // Inside an array item, a relative path stays in that item, and `$` reaches the root:
 * // in `$.lines.[2].quantity`, ref('stock') resolves to `$.lines.[2].stock`
 * // and ref('$.maxQuantity') to `$.maxQuantity`
 * object({
 *   maxQuantity: number(),
 *   lines: array(
 *     object({
 *       stock: number(),
 *       quantity: number().max(ref('stock')).max(ref('$.maxQuantity')),
 *     })
 *   ),
 * })
 *
 * @example
 * // Reference a field inside a sibling object
 * ref('address.zipCode')
 *
 * @see {@link v} - For static/constant values
 * @see {@link r} - Shorthand alias for ref()
 */
export function ref<const T extends string>(path: T): Reference<T> {
  return {
    type: REFERENCE_TYPE,
    path,
  };
}
