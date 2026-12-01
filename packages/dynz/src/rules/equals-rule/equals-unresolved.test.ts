import { describe, expect, it } from "vitest";
import { ref } from "../../reference";
import { date, number, object, string } from "../../schemas";
import { validate } from "../../validate";

describe("equals with an unresolved parameter", () => {
  it("passes when the referenced field is empty", async () => {
    const eqSchema = object({ a: string().optional(), b: string().equals(ref("a")) });

    expect(await validate(eqSchema, undefined, { b: "x" })).toEqual({ success: true, values: { b: "x" } });
  });

  it("behaves like min, which also passes when its reference is empty", async () => {
    const minSchema = object({ a: number().optional(), b: number().min(ref("a")) });

    expect((await validate(minSchema, undefined, { b: 1 })).success).toBe(true);
  });

  it("passes when the referenced field is not included", async () => {
    const schema = object({
      a: string().setIncluded(false),
      b: string().equals(ref("a")),
    });

    expect((await validate(schema, undefined, { b: "x" })).success).toBe(true);
  });

  it("passes when the referenced value can't be converted to the field's type", async () => {
    const schema = object({ a: string().optional(), b: date().equals(ref("a")) });

    expect((await validate(schema, undefined, { a: "not a date", b: new Date() })).success).toBe(true);
  });

  it("still compares against a resolved value", async () => {
    const schema = object({ a: string().optional(), b: string().equals(ref("a")) });

    expect((await validate(schema, undefined, { a: "x", b: "x" })).success).toBe(true);
    expect(await validate(schema, undefined, { a: "x", b: "y" })).toEqual({
      success: false,
      errors: [
        expect.objectContaining({
          code: "equals",
          path: "$.b",
          equals: "x",
          message: "The value for schema $.b does not equal x",
        }),
      ],
    });
  });

  it("fails a password confirmation when the password is required and empty", async () => {
    const schema = object({ password: string(), confirmPassword: string().equals(ref("password")) });

    const result = await validate(schema, undefined, { confirmPassword: "secret" });

    expect(result.success).toBe(false);
    expect(result.success === false && result.errors.map((error) => error.path)).toEqual(["$.password"]);
  });
});
