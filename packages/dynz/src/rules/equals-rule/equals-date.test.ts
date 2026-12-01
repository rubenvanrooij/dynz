import { describe, expect, it } from "vitest";
import { eq } from "../../functions";
import { ref } from "../../reference";
import { boolean, date, object } from "../../schemas";
import { validate } from "../../validate";

const instant = new Date("2026-03-01T10:00:00Z");

describe("equals on date fields", () => {
  const schema = object({
    a: date().optional(),
    b: date().equals(ref("a")),
  });

  it("passes when both dates are the same instant", async () => {
    expect((await validate(schema, undefined, { a: instant, b: new Date(instant) })).success).toBe(true);
  });

  it("passes for the same instant written with different time-zone offsets", async () => {
    const coercing = object({
      a: date().optional().setCoerce(true),
      b: date().setCoerce(true).equals(ref("a")),
    });

    const result = await validate(coercing, undefined, {
      a: "2026-03-01T12:00:00+02:00",
      b: "2026-03-01T05:00:00-05:00",
    });

    expect(result.success).toBe(true);
  });

  it("fails with code equals when the dates differ", async () => {
    const other = new Date("2026-03-01T10:00:01Z");

    expect(await validate(schema, undefined, { a: instant, b: other })).toEqual({
      success: false,
      errors: [expect.objectContaining({ code: "equals", path: "$.b", equals: instant })],
    });
  });

  it("passes when the parameter is unresolved", async () => {
    expect((await validate(schema, undefined, { b: instant })).success).toBe(true);
  });

  it("compares against a static date", async () => {
    const fixed = object({ b: date().equals(instant, "must_be_launch_day") });

    expect((await validate(fixed, undefined, { b: new Date(instant) })).success).toBe(true);
    expect(await validate(fixed, undefined, { b: new Date("2026-03-02T10:00:00Z") })).toEqual({
      success: false,
      errors: [expect.objectContaining({ code: "equals", customCode: "must_be_launch_day", path: "$.b" })],
    });
  });

  it("is available inside when()", async () => {
    const conditional = object({
      a: date(),
      sameDay: boolean(),
      b: date().when(eq(ref("sameDay"), true), (rules) => rules.equals(ref("a"))),
    });

    expect(conditional.fields.b.rules[0]).toMatchObject({
      type: "conditional",
      cases: [{ then: { type: "equals", equals: ref("a") } }],
    });

    const other = new Date("2026-03-02T10:00:00Z");
    expect((await validate(conditional, undefined, { a: instant, sameDay: true, b: instant })).success).toBe(true);
    expect((await validate(conditional, undefined, { a: instant, sameDay: true, b: other })).success).toBe(false);
    expect((await validate(conditional, undefined, { a: instant, sameDay: false, b: other })).success).toBe(true);
  });

  it("validates notEquals inside when()", async () => {
    const conditional = object({
      a: date(),
      differentDay: boolean(),
      b: date().when(eq(ref("differentDay"), true), (rules) => rules.notEquals(ref("a"))),
    });

    expect(await validate(conditional, undefined, { a: instant, differentDay: true, b: instant })).toEqual({
      success: false,
      errors: [expect.objectContaining({ code: "not_equals", path: "$.b" })],
    });
    expect((await validate(conditional, undefined, { a: instant, differentDay: false, b: instant })).success).toBe(
      true
    );
  });
});

describe("notEquals on date fields", () => {
  const schema = object({
    a: date().optional(),
    b: date().notEquals(ref("a")),
  });

  it("fails with code not_equals when both dates are the same instant", async () => {
    expect(await validate(schema, undefined, { a: instant, b: new Date(instant) })).toEqual({
      success: false,
      errors: [expect.objectContaining({ code: "not_equals", path: "$.b", notEquals: instant })],
    });
  });

  it("fails for the same instant written with different time-zone offsets", async () => {
    const coercing = object({
      a: date().optional().setCoerce(true),
      b: date().setCoerce(true).notEquals(ref("a")),
    });

    const result = await validate(coercing, undefined, {
      a: "2026-03-01T12:00:00+02:00",
      b: "2026-03-01T10:00:00Z",
    });

    expect(result.success).toBe(false);
  });

  it("passes when the dates differ", async () => {
    expect((await validate(schema, undefined, { a: instant, b: new Date("2026-03-01T10:00:01Z") })).success).toBe(true);
  });

  it("passes when the parameter is unresolved", async () => {
    expect((await validate(schema, undefined, { b: instant })).success).toBe(true);
  });
});
