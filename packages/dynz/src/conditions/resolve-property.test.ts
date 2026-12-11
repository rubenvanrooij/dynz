import { describe, expect, it } from "vitest";
import { v } from "../functions";
import { eq } from "../functions/equals-function";
import { ref } from "../reference";
import { boolean, discriminatedUnion, object, string } from "../schemas";
import type { ResolveContext } from "../types";
import { validate } from "../validate";
import { resolveProperty } from "./resolve-property";

describe("resolveProperty", () => {
  it("should return default value when property is undefined", () => {
    const schema = string();
    const context: ResolveContext = {
      schema,
      values: "hello",
    };

    const result = resolveProperty("required", "$", true, context);

    expect(result).toBe(true);
  });

  it("should return false default value when property is undefined", () => {
    const schema = string();
    const context: ResolveContext = {
      schema,
      values: "hello",
    };

    const result = resolveProperty("required", "$", false, context);

    expect(result).toBe(false);
  });

  it("should return boolean value when property is false", () => {
    const schema = string().optional();
    const context: ResolveContext = {
      schema,
      values: "hello",
    };

    const result = resolveProperty("required", "$", true, context);

    expect(result).toBe(false);
  });

  it("should return boolean value when property is true", () => {
    const schema = string().setRequired(true);
    const context: ResolveContext = {
      schema,
      values: "hello",
    };

    const result = resolveProperty("required", "$", false, context);

    expect(result).toBe(true);
  });

  it("should resolve condition when property is a predicate - nested path", () => {
    const rootSchema = object({
      name: string().setRequired(eq(ref("$.status"), v("active"))),
      status: string(),
    });
    const context: ResolveContext = {
      schema: rootSchema,
      values: { status: "active", name: "John" },
    };

    const result = resolveProperty("required", "$.name", true, context);

    expect(result).toBe(true);
  });

  it("should return false when mutable property is false", () => {
    const schema = string().setMutable(false);
    const context: ResolveContext = {
      schema,
      values: "hello",
    };

    const result = resolveProperty("mutable", "$", true, context);

    expect(result).toBe(false);
  });

  it("should return true when included property is undefined (default)", () => {
    const schema = string();
    const context: ResolveContext = {
      schema,
      values: "hello",
    };

    const result = resolveProperty("included", "$", true, context);

    expect(result).toBe(true);
  });

  describe("paths through a discriminated union", () => {
    const schema = object({
      payment: discriminatedUnion("method", [
        { method: "card", card: string(), holder: string() },
        { method: "iban", iban: string(), holder: object({ name: string() }) },
      ]),
    });
    const resolveIncluded = (path: string, values: unknown) =>
      resolveProperty("included", path, true, { schema, values });

    it("is not included when the active member declares a parent of the path as a leaf", () => {
      expect(resolveIncluded("$.payment.holder.name", { payment: { method: "card", holder: "Jan" } })).toBe(false);
      expect(resolveIncluded("$.payment.holder.name", { payment: { method: "card" } })).toBe(false);
    });

    it("is included when the member declaring the path is active", () => {
      expect(resolveIncluded("$.payment.holder.name", { payment: { method: "iban", holder: { name: "Jan" } } })).toBe(
        true
      );
    });

    it("is not included when the union is absent", () => {
      expect(resolveIncluded("$.payment.holder.name", {})).toBe(false);
    });

    it("is not included for a path no member declares", () => {
      expect(resolveIncluded("$.payment.doesNotExist", { payment: { method: "card" } })).toBe(false);
    });
  });

  // `$.flag` and `$.a.flag` differ, so a relative `ref("flag")` on the root gives a different
  // result depending on the path it is resolved with.
  describe("a predicate on the root", () => {
    const fields = {
      flag: boolean().optional(),
      a: object({ flag: boolean().optional(), b: string() }),
    };

    it("is evaluated with path $, so ref() reads a field of the root", () => {
      const schema = object(fields).setMutable(eq(ref("flag"), v(true)));
      const context: ResolveContext = { schema, values: { flag: true, a: { flag: false, b: "x" } } };

      expect(resolveProperty("mutable", "$.a.b", true, context)).toBe(true);
      expect(resolveProperty("mutable", "$.a", true, context)).toBe(true);
      expect(resolveProperty("mutable", "$", true, context)).toBe(true);
    });

    it("applies its result to every field, also when a nested field of the same name differs", () => {
      const schema = object(fields).setMutable(eq(ref("flag"), v(true)));
      const context: ResolveContext = { schema, values: { flag: false, a: { flag: true, b: "x" } } };

      expect(resolveProperty("mutable", "$.a.b", true, context)).toBe(false);
    });

    it("lets a nested field change when the root is mutable", async () => {
      const schema = object(fields).setMutable(eq(ref("flag"), v(true)));

      const result = await validate(
        schema,
        { flag: true, a: { flag: false, b: "x" } },
        { flag: true, a: { flag: false, b: "y" } }
      );

      expect(result.success).toBe(true);
    });
  });

  describe("required is not inherited", () => {
    const schema = object({
      p: object({ name: string(), nick: string().optional() }).optional(),
    });

    it("requires a field of an optional object when the object is present", () => {
      const context: ResolveContext = { schema, values: { p: {} } };

      expect(resolveProperty("required", "$.p", true, context)).toBe(false);
      expect(resolveProperty("required", "$.p.name", true, context)).toBe(true);
      expect(resolveProperty("required", "$.p.nick", true, context)).toBe(false);
    });

    it("evaluates only the field's own required predicate", () => {
      const withPredicate = object({
        mode: string().optional(),
        p: object({ name: string() }).setRequired(eq(ref("mode"), v("strict"))),
      });
      const context: ResolveContext = { schema: withPredicate, values: { mode: "loose", p: {} } };

      expect(resolveProperty("required", "$.p", true, context)).toBe(false);
      expect(resolveProperty("required", "$.p.name", true, context)).toBe(true);
    });

    it("still inherits included and mutable", () => {
      const fixed = object({
        p: object({ name: string() }).setIncluded(false).setMutable(false),
      });
      const context: ResolveContext = { schema: fixed, values: {} };

      expect(resolveProperty("included", "$.p.name", true, context)).toBe(false);
      expect(resolveProperty("mutable", "$.p.name", true, context)).toBe(false);
    });
  });
});
