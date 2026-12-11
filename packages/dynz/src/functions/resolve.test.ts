import { describe, expect, it } from "vitest";
import { ref } from "../reference";
import { array, discriminatedUnion, object, string } from "../schemas";
import { SchemaType } from "../types";
import { getNested } from "../utils";
import { eq } from "./equals-function";
import { resolve, resolvePredicate } from "./resolve";

describe("resolve", () => {
  describe("reference to a discriminated union's discriminator", () => {
    const schema = object({
      options: array(
        discriminatedUnion("type", [
          { type: "always", value: string() },
          { type: "disabled", value: string() },
          { type: "conditionally", condition: string(), value: string() },
        ])
      ),
    });
    const values = { options: [{ type: "always", value: "a" }] };
    const context = { schema, values };

    it("getNested pairs the discriminator value with an options schema", () => {
      expect(getNested("$.options.0.type", schema, values)).toEqual({
        value: "always",
        schema: { type: SchemaType.OPTIONS, options: ["always", "disabled", "conditionally"] },
      });
    });

    it("resolves the discriminator value", () => {
      expect(resolve(ref("$.options.0.type"), "$", context)).toBe("always");
    });

    it("resolves a predicate on the discriminator", () => {
      expect(resolvePredicate(eq(ref("$.options.0.type"), "always"), "$", context)).toBe(true);
      expect(resolvePredicate(eq(ref("$.options.0.type"), "disabled"), "$", context)).toBe(false);
    });

    it("still resolves a member field", () => {
      expect(resolve(ref("$.options.0.value"), "$", context)).toBe("a");
    });
  });

  describe("reference into a path another union member declares", () => {
    const schema = object({
      payment: discriminatedUnion("method", [
        { method: "card", holder: string() },
        { method: "iban", holder: object({ name: string() }) },
      ]),
    });

    it("resolves to undefined while a member declaring a leaf there is active", () => {
      expect(resolve(ref("$.payment.holder.name"), "$", { schema, values: { payment: { method: "card" } } })).toBe(
        undefined
      );
    });

    it("resolves the value while its own member is active", () => {
      expect(
        resolve(ref("$.payment.holder.name"), "$", {
          schema,
          values: { payment: { method: "iban", holder: { name: "Jan" } } },
        })
      ).toBe("Jan");
    });
  });
});

describe("ref() to normalized string and coerced values", () => {
  const schema = object({
    amount: { type: SchemaType.NUMBER, coerce: true, default: 7 },
    nickname: string().optional().setBlankAsAbsent(),
    name: string().optional(),
    code: string().optional().setTrim(),
  });
  const values = { amount: "", nickname: "  ", name: "", code: " abc " };

  it("resolves a coerced number given an empty string to its default", () => {
    expect(getNested("$.amount", schema, values)?.value).toBe(7);
    expect(resolve(ref("amount"), "$.name", { schema, values })).toBe(7);
  });

  it("resolves a blank blankAsAbsent field to undefined", () => {
    expect(getNested("$.nickname", schema, values)?.value).toBeUndefined();
    expect(resolve(ref("nickname"), "$.name", { schema, values })).toBeUndefined();
  });

  it("resolves a trimmed field to the trimmed value", () => {
    expect(resolve(ref("code"), "$.name", { schema, values })).toBe("abc");
  });

  it("follows the context's blankAsAbsent for fields that don't set it", () => {
    expect(resolve(ref("name"), "$.code", { schema, values })).toBe("");
    expect(getNested("$.name", schema, values, { blankAsAbsent: true })?.value).toBeUndefined();
    expect(resolve(ref("name"), "$.code", { schema, values, blankAsAbsent: true })).toBeUndefined();
  });
});
