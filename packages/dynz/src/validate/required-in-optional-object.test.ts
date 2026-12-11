import { describe, expect, it } from "vitest";
import { array, object, string } from "../schemas";
import { validate } from "./validate";

const errorsOf = (result: Awaited<ReturnType<typeof validate>>) =>
  result.success ? [] : result.errors.map((error) => [error.path, error.code]);

describe("a required field inside an optional object", () => {
  const schema = object({ p: object({ name: string() }).optional() });

  it("is required when the object is present", async () => {
    expect(errorsOf(await validate(schema, undefined, { p: {} }))).toEqual([["$.p.name", "required"]]);
  });

  it("passes when the object is absent", async () => {
    expect(await validate(schema, undefined, {})).toEqual({ success: true, values: {} });
  });

  it("passes when the object is null", async () => {
    expect((await validate(schema, undefined, { p: null })).success).toBe(true);
  });

  it("passes when it is filled in", async () => {
    expect((await validate(schema, undefined, { p: { name: "x" } })).success).toBe(true);
  });

  it("applies at every level of nesting", async () => {
    const nested = object({ p: object({ q: object({ name: string() }) }).optional() });

    expect(errorsOf(await validate(nested, undefined, { p: {} }))).toEqual([["$.p.q", "required"]]);
    expect(errorsOf(await validate(nested, undefined, { p: { q: {} } }))).toEqual([["$.p.q.name", "required"]]);
  });

  it("applies to the objects of an optional array", async () => {
    const list = object({ items: array(object({ name: string() })).optional() });

    expect((await validate(list, undefined, {})).success).toBe(true);
    expect(errorsOf(await validate(list, undefined, { items: [{ name: "x" }, {}] }))).toEqual([
      ["$.items.[1].name", "required"],
    ]);
  });

  it("applies to optional array items that are present", async () => {
    const list = object({ items: array(object({ name: string() }).optional()) });

    expect(errorsOf(await validate(list, undefined, { items: [{}] }))).toEqual([["$.items.[0].name", "required"]]);
  });
});

describe("an excluded or fixed ancestor", () => {
  it("still excludes its fields", async () => {
    const schema = object({ p: object({ name: string() }).setIncluded(false) });

    expect((await validate(schema, undefined, {})).success).toBe(true);
    expect(errorsOf(await validate(schema, undefined, { p: { name: "x" } }))).toEqual([["$.p", "included"]]);
  });

  it("still fixes its fields", async () => {
    const schema = object({ p: object({ name: string() }).setMutable(false) });

    expect(errorsOf(await validate(schema, { p: { name: "x" } }, { p: { name: "y" } }))).toEqual([
      ["$.p", "immutable"],
    ]);
  });
});
