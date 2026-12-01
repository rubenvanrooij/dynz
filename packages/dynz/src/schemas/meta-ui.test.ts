import { describe, expect, expectTypeOf, it } from "vitest";
import type { Schema, SchemaMeta } from "../types";
import { ref } from "../reference";
import { validate } from "../validate";
import {
  _enum,
  array,
  boolean,
  date,
  discriminatedUnion,
  expr,
  file,
  literal,
  number,
  object,
  options,
  string,
} from ".";

describe("meta and ui on the core schema types", () => {
  it("accepts a plain schema object with meta and ui", () => {
    const s: Schema = { type: "string", meta: { title: "Name" }, ui: { widget: "text" } };

    expect(s.meta?.title).toBe("Name");
    expectTypeOf<Schema["meta"]>().toEqualTypeOf<SchemaMeta | undefined>();
  });

  it("rejects a meta member of the wrong type", () => {
    // @ts-expect-error -- `title` must be a string
    const s: Schema = { type: "string", meta: { title: 1 } };

    expect(s.type).toBe("string");
  });

  it("rejects a ui value that is not JSON", () => {
    // @ts-expect-error -- `ui` values must be JSON values
    const s: Schema = { type: "string", ui: { onClick: () => undefined } };

    expect(s.type).toBe("string");
  });

  it("keeps fluent schemas with setMeta, describe and setUi assignable to Schema", () => {
    const s = string().setMeta({ title: "Name" }).describe("Your name").setUi({ widget: "text" });
    const asSchema: Schema = s;

    expectTypeOf(s).toExtend<Schema>();
    expect(asSchema.meta).toEqual({ title: "Name", description: "Your name" });
    expect(asSchema.ui).toEqual({ widget: "text" });

    const nested: Schema = object({
      name: s,
      tags: array(string().setUi({ widget: "chip" })).describe("Tags"),
    }).setUi({ layout: "grid" });
    expect(nested.ui).toEqual({ layout: "grid" });
  });

  it("ignores meta and ui during validation", async () => {
    const plain = {
      type: "object",
      meta: { title: "Person", description: "A person" },
      ui: { layout: "grid" },
      fields: {
        name: { type: "string", meta: { title: "Name" }, ui: { widget: "text" } },
        age: { type: "number", meta: { deprecated: true }, ui: { widget: "slider", step: 1 } },
      },
    } as const satisfies Schema;

    await expect(validate(plain, undefined, { name: "Ada", age: 36 })).resolves.toEqual({
      success: true,
      values: { name: "Ada", age: 36 },
    });

    const bare = {
      type: "object",
      fields: { name: { type: "string" }, age: { type: "number" } },
    } as const satisfies Schema;

    // Errors carry the schema they belong to, so compare everything except that.
    const strip = (result: Awaited<ReturnType<typeof validate>>) =>
      result.success ? result : result.errors.map(({ schema: _schema, ...error }) => error);

    const withMeta = await validate(plain, undefined, { name: 1 });
    const withoutMeta = await validate(bare, undefined, { name: 1 });
    expect(withMeta.success).toBe(false);
    expect(strip(withMeta)).toEqual(strip(withoutMeta));
  });
});

const builders = {
  string: () => string(),
  number: () => number(),
  boolean: () => boolean(),
  date: () => date(),
  file: () => file(),
  enum: () => _enum({ A: "a", B: "b" }),
  options: () => options(["a", "b"]),
  literal: () => literal("x"),
  expression: () => expr(ref("name")),
  array: () => array(string()),
  object: () => object({ name: string() }),
  discriminatedUnion: () =>
    discriminatedUnion("kind", [
      { kind: "a", a: string() },
      { kind: "b", b: number() },
    ]),
};

describe.each(Object.entries(builders))("%s builder", (_name, build) => {
  it("merges successive setUi calls", () => {
    const s = build().setUi({ label: "A" }).setUi({ widget: "textarea" });

    expect(s.ui).toEqual({ label: "A", widget: "textarea" });
  });

  it("lets a later setUi call override a key", () => {
    const s = build().setUi({ label: "A", widget: "text" }).setUi({ widget: "textarea" });

    expect(s.ui).toEqual({ label: "A", widget: "textarea" });
  });

  it("merges successive setMeta and describe calls", () => {
    const s = build().setMeta({ title: "A" }).setMeta({ deprecated: true }).describe("B");

    expect(s.meta).toEqual({ title: "A", deprecated: true, description: "B" });
  });

  it("does not mutate the earlier builder", () => {
    const first = build().setUi({ label: "A" });
    first.setUi({ widget: "textarea" });

    expect(first.ui).toEqual({ label: "A" });
  });
});
