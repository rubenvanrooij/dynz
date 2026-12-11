import type { ParamaterValue, Static } from "../functions";
import type { ValueType } from "./schema";
import type { BaseErrorMessage } from "./validate";

export type Unpacked<T> = T extends (infer U)[] ? U : T;

export type Optional<T, K extends keyof T> = Pick<Partial<T>, K> & Omit<T, K>;

export type Prettify<T> = {
  [K in keyof T]: T[K];
} & {};

export type Filter<T extends unknown[], A> = T extends []
  ? []
  : T extends [infer H, ...infer R]
    ? H extends A
      ? Filter<R, A>
      : [H, ...Filter<R, A>]
    : T;

export type JsonPrimitive = string | number | boolean;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };
export type JsonRecord = { [key: string]: JsonValue };

/**
 * A value as a schema stores it: its form after JSON serialization. A `Date` becomes its
 * RFC 3339 string, also inside arrays and objects (see `serializeDates`). Everything else
 * keeps its type.
 */
export type Serialized<T> = T extends Date
  ? string
  : T extends readonly (infer U)[]
    ? Serialized<U>[]
    : T extends Record<string, unknown>
      ? { [K in keyof T]: Serialized<T[K]> }
      : T;

export type Value<T extends ParamaterValue> = T extends Static ? T["value"] : ValueType;

export type ErrorMessageFromRule<
  TRule extends { type: string; code?: string | undefined },
  TValue = unknown,
  TKey extends keyof TRule = never,
> = Prettify<
  BaseErrorMessage & Omit<TRule, "code" | "type" | TKey> & { code: TRule["type"] } & { [K in TKey]: TValue }
>;
