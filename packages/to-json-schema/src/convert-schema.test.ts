import type { Schema } from "dynz";
import {
  array,
  boolean,
  date,
  discriminatedUnion,
  eq,
  file,
  literal,
  number,
  object,
  options,
  ref,
  string,
  v,
} from "dynz";
import { describe, expect, it, vi } from "vitest";
import { convertSchema } from "./convert-schema";
import type { ConversionContext } from "./types";

const ctx: ConversionContext = { path: "$", errorMode: "ignore", mode: "input", strict: false, unionKeyword: "oneOf" };

describe("convertSchema", () => {
  it("converts primitive schemas", () => {
    expect(convertSchema(string(), ctx)).toEqual({ type: "string" });
    expect(convertSchema(number(), ctx)).toEqual({ type: "number" });
    expect(convertSchema(boolean(), ctx)).toEqual({ type: "boolean" });
    expect(convertSchema(date(), ctx)).toEqual({
      type: "string",
      anyOf: [{ format: "date-time" }, { format: "date" }],
    });
  });

  it("converts a calendar-date string to format date", () => {
    expect(convertSchema(string().isoDate(), ctx)).toEqual({ type: "string", format: "date" });
  });

  it("converts a literal schema, including null", () => {
    expect(convertSchema(literal("admin"), ctx)).toEqual({ const: "admin" });
    expect(convertSchema(literal(null), ctx)).toEqual({ const: null });
  });

  it("converts an enum schema", () => {
    const schema: Schema = { type: "enum", enum: { A: "a", B: "b" } };

    expect(convertSchema(schema, ctx)).toEqual({ type: "string", enum: ["a", "b"] });
  });

  it("converts an options schema, honoring statically enabled/disabled entries", () => {
    const schema: Schema = {
      type: "options",
      options: ["a", { enabled: true, value: "b" }, { enabled: false, value: "c" }],
    };

    expect(convertSchema(schema, ctx)).toEqual({ type: "string", enum: ["a", "b"] });
  });

  it("keeps a predicate-enabled option and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const schema: Schema = {
      type: "options",
      options: [{ enabled: eq(ref("type"), v("x")), value: "d" }],
    };

    expect(convertSchema(schema, { ...ctx, errorMode: "warn" })).toEqual({ type: "string", enum: ["d"] });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("converts a file schema to a base64-encoded string", () => {
    expect(convertSchema(file(), ctx)).toEqual({ type: "string", contentEncoding: "base64" });
    expect(convertSchema(file(), { ...ctx, strict: true })).toEqual({ type: "string", contentEncoding: "base64" });
  });

  it("converts a file schema with a static mime_type rule", () => {
    const schema = file().mimeType(v("image/png"));

    expect(convertSchema(schema, ctx)).toEqual({
      type: "string",
      contentEncoding: "base64",
      contentMediaType: "image/png",
    });
  });

  it("converts an expression schema to an unconstrained schema", () => {
    const schema: Schema = { type: "expression", value: v(1) };

    expect(convertSchema(schema, ctx)).toEqual({});
  });

  it("converts an array schema, applying items and entry-count rules", () => {
    const schema = array(string()).min(1).max(3);

    expect(convertSchema(schema, ctx)).toEqual({
      type: "array",
      items: { type: "string" },
      minItems: 1,
      maxItems: 3,
    });
  });

  it("converts an object schema, marking only statically-mandatory fields as required", () => {
    const schema = object({
      name: string(),
      nickname: string().optional(),
      role: string().setRequired(eq(ref("type"), v("admin"))),
      conditional: string().setIncluded(eq(ref("type"), v("admin"))),
    });

    expect(convertSchema(schema, ctx)).toEqual({
      type: "object",
      properties: {
        name: { type: "string" },
        nickname: { type: "string" },
        role: { type: "string" },
        conditional: { type: "string" },
      },
      required: ["name"],
    });
  });

  it("omits statically excluded fields entirely", () => {
    const schema = object({
      name: string(),
      hidden: string().setIncluded(false),
    });

    // dynz errors on any value present for an excluded field (or strips it), so emitting
    // it would describe a document the validator refuses.
    expect(convertSchema(schema, ctx)).toEqual({
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
    });
  });

  it("omits statically excluded fields in 'output' mode too", () => {
    const schema = object({ name: string(), hidden: string().setIncluded(false) });

    expect(convertSchema(schema, { ...ctx, mode: "output" })).toEqual({
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
    });
  });

  it("omits statically excluded fields from a discriminated union member", () => {
    const schema: Schema = {
      type: "discriminated_union",
      key: "kind",
      schemas: [{ kind: "a", value: string(), hidden: string().setIncluded(false) }],
    };

    expect(convertSchema(schema, ctx)).toEqual({
      oneOf: [
        {
          type: "object",
          properties: { kind: { const: "a" }, value: { type: "string" } },
          required: ["kind", "value"],
        },
      ],
    });
  });

  it("omits expression fields from an object in 'input' mode (default) but includes them in 'output' mode", () => {
    const schema = object({
      name: string(),
      computed: { type: "expression", value: v(1) },
    });

    expect(convertSchema(schema, ctx)).toEqual({
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
    });

    expect(convertSchema(schema, { ...ctx, mode: "output" })).toEqual({
      type: "object",
      properties: { name: { type: "string" }, computed: {} },
      required: ["name", "computed"],
    });
  });

  it("omits expression fields from a discriminated union member in 'input' mode but includes them in 'output' mode", () => {
    const schema: Schema = {
      type: "discriminated_union",
      key: "kind",
      schemas: [{ kind: "a", value: string(), computed: { type: "expression", value: v(1) } }],
    };

    expect(convertSchema(schema, ctx)).toEqual({
      oneOf: [
        {
          type: "object",
          properties: { kind: { const: "a" }, value: { type: "string" } },
          required: ["kind", "value"],
        },
      ],
    });

    expect(convertSchema(schema, { ...ctx, mode: "output" })).toEqual({
      oneOf: [
        {
          type: "object",
          properties: { kind: { const: "a" }, value: { type: "string" }, computed: {} },
          required: ["kind", "value", "computed"],
        },
      ],
    });
  });

  it("converts a discriminated union to oneOf, dropping non-schema sibling entries", () => {
    // Built as a plain schema literal: the discriminatedUnion() fluent builder's CheckMember
    // constraint statically forbids non-schema sibling fields, but the underlying
    // DiscriminatedUnionSchema type still allows them (e.g. for dynamically constructed schemas).
    const schema: Schema = {
      type: "discriminated_union",
      key: "kind",
      schemas: [
        { kind: "a", value: string() },
        { kind: "b", value: number(), meta: "ignored" },
      ],
    };

    expect(convertSchema(schema, ctx)).toEqual({
      oneOf: [
        {
          type: "object",
          properties: { kind: { const: "a" }, value: { type: "string" } },
          required: ["kind", "value"],
        },
        {
          type: "object",
          properties: { kind: { const: "b" }, value: { type: "number" } },
          required: ["kind", "value"],
        },
      ],
    });
  });

  it("wraps private fields in the plain/masked shape", () => {
    const schema = string().setPrivate(true);

    expect(convertSchema(schema, ctx)).toEqual({
      oneOf: [
        {
          type: "object",
          properties: { state: { const: "plain" }, value: { type: "string" } },
          required: ["state"],
        },
        {
          type: "object",
          properties: { state: { const: "masked" }, value: { type: "string" } },
          required: ["state", "value"],
        },
      ],
    });
  });

  describe("private field default and meta", () => {
    const masked = {
      type: "object",
      properties: { state: { const: "masked" }, value: { type: "string" } },
      required: ["state", "value"],
    };

    it("puts the default on the wrapper in its plain wire form, not on the inner value", () => {
      expect(convertSchema(string().setPrivate(true).setDefault("x"), ctx)).toEqual({
        oneOf: [
          { type: "object", properties: { state: { const: "plain" }, value: { type: "string" } }, required: ["state"] },
          masked,
        ],
        default: { state: "plain", value: "x" },
      });
    });

    it("serializes a Date default to an ISO string inside the wrapper default", () => {
      const defaultDate = new Date("2024-01-01T00:00:00.000Z");
      const result = convertSchema(date().setPrivate(true).setDefault(defaultDate), ctx);
      expect(result.default).toEqual({ state: "plain", value: "2024-01-01T00:00:00.000Z" });
      expect(JSON.stringify(result.oneOf)).not.toContain('"default"');
    });

    it("puts the meta annotation keys on the wrapper, not on the inner value", () => {
      const schema = string()
        .setPrivate(true)
        .setMeta({ id: "secret", title: "Secret", description: "A secret", deprecated: true });
      expect(convertSchema(schema, ctx)).toEqual({
        oneOf: [
          { type: "object", properties: { state: { const: "plain" }, value: { type: "string" } }, required: ["state"] },
          masked,
        ],
        $id: "secret",
        title: "Secret",
        description: "A secret",
        deprecated: true,
      });
    });

    it("keeps pass-through meta keys on the inner value, where they describe the value", () => {
      const schema = string()
        .setPrivate(true)
        .setMeta({ title: "Email", examples: ["a@b.nl"], format: "email" });
      expect(convertSchema(schema, ctx)).toEqual({
        oneOf: [
          {
            type: "object",
            properties: {
              state: { const: "plain" },
              value: { type: "string", examples: ["a@b.nl"], format: "email" },
            },
            required: ["state"],
          },
          masked,
        ],
        title: "Email",
      });
    });

    it("keeps the default on the wrapper of a non-mandatory field in a strict object", () => {
      const schema = object({ secret: string().optional().setPrivate(true).setDefault("x") });
      const result = convertSchema(schema, { ...ctx, strict: true, unionKeyword: "anyOf" });
      const secret = result.properties?.secret as { anyOf: Record<string, unknown>[] };

      // strict wraps the non-mandatory field in anyOf [field, null]; the field is the privacy wrapper
      expect(secret.anyOf[1]).toEqual({ type: "null" });
      expect(secret.anyOf[0]?.default).toEqual({ state: "plain", value: "x" });
      expect(JSON.stringify(secret.anyOf[0]?.anyOf)).not.toContain('"default"');
    });
  });

  it("carries over a static default value", () => {
    expect(convertSchema(string().setDefault("hi"), ctx)).toEqual({ type: "string", default: "hi" });
  });

  it("serializes a Date default to an ISO string", () => {
    const defaultDate = new Date("2024-01-01T00:00:00.000Z");
    expect(convertSchema(date().setDefault(defaultDate), ctx)).toEqual({
      type: "string",
      anyOf: [{ format: "date-time" }, { format: "date" }],
      default: defaultDate.toISOString(),
    });
  });

  describe("date fields", () => {
    const dateNode = { type: "string", anyOf: [{ format: "date-time" }, { format: "date" }] };

    it("keeps default and meta on the date node itself, next to anyOf", () => {
      const schema = date().setDefault(new Date("2024-01-01T00:00:00.000Z")).setMeta({ title: "Start" });
      expect(convertSchema(schema, ctx)).toEqual({
        ...dateNode,
        default: "2024-01-01T00:00:00.000Z",
        title: "Start",
      });
    });

    it("puts the whole date node, anyOf included, inside the privacy wrapper", () => {
      expect(convertSchema(date().setPrivate(true), ctx)).toEqual({
        oneOf: [
          { type: "object", properties: { state: { const: "plain" }, value: dateNode }, required: ["state"] },
          {
            type: "object",
            properties: { state: { const: "masked" }, value: { type: "string" } },
            required: ["state", "value"],
          },
        ],
      });
    });

    it("adds nothing for date rules, so no keyword ends up inside one anyOf branch", () => {
      const schema = date()
        .min(new Date("2024-01-01T00:00:00Z"))
        .max(new Date("2025-01-01T00:00:00Z"))
        .after(new Date("2024-01-01T00:00:00Z"))
        .before(new Date("2025-01-01T00:00:00Z"));
      expect(convertSchema(schema, ctx)).toEqual(dateNode);
    });

    it("moves the type into the branches under strict, as Anthropic rejects type next to anyOf", () => {
      expect(convertSchema(date(), { ...ctx, strict: true })).toEqual({
        anyOf: [
          { type: "string", format: "date-time" },
          { type: "string", format: "date" },
        ],
      });
    });
  });

  it("maps meta.title, meta.description and meta.deprecated onto the same-named JSON Schema keys", () => {
    const schema = string().setMeta({ title: "Name", description: "The user's name", deprecated: true });
    expect(convertSchema(schema, ctx)).toEqual({
      type: "string",
      title: "Name",
      description: "The user's name",
      deprecated: true,
    });
  });

  it("maps meta.id onto the JSON Schema $id keyword", () => {
    const schema = string().setMeta({ id: "userName" });
    expect(convertSchema(schema, ctx)).toEqual({ type: "string", $id: "userName" });
  });

  it("passes unknown custom meta keys through onto the JSON Schema output", () => {
    const schema = string().setMeta({ examples: ["Jane"] });
    expect(convertSchema(schema, ctx)).toEqual({ type: "string", examples: ["Jane"] });
  });

  it("does not list a defaulted field as required, even though dynz treats it as required by default", () => {
    // dynz now fills a static default in whenever a field is left empty, and that
    // default satisfies `required` there too — so listing the field as `required`
    // *and* handing it a `default` would tell every JSON Schema / OpenAPI consumer two
    // contradictory things at once.
    const schema = object({
      currency: options(["EUR", "USD"] as const).setDefault("EUR"),
      amount: number(),
    });

    expect(convertSchema(schema, ctx)).toEqual({
      type: "object",
      properties: {
        currency: { enum: ["EUR", "USD"], type: "string", default: "EUR" },
        amount: { type: "number" },
      },
      required: ["amount"],
    });
  });

  it("excludes a defaulted field from required even when .setRequired(true) was called explicitly", () => {
    // required: true (explicit) and required left unset both resolve identically at
    // validate() time — dynz has no way to tell "explicitly required" apart from
    // "required by default", so this stays consistent with the unset case above rather
    // than treating the explicit call as a stronger signal it isn't.
    const schema = object({
      currency: options(["EUR", "USD"] as const)
        .setRequired(true)
        .setDefault("EUR"),
    });

    expect(convertSchema(schema, ctx)).toEqual({
      type: "object",
      properties: {
        currency: { enum: ["EUR", "USD"], type: "string", default: "EUR" },
      },
    });
  });

  it("excludes a defaulted discriminated union from required and carries its default over", () => {
    // isMandatory excludes any schema with `default !== undefined` from `required`
    // generically, with no type-specific logic — this confirms that already covers
    // discriminatedUnion()'s .setDefault() with no changes needed on this side.
    const schema = object({
      contact: discriminatedUnion("kind", [
        { kind: "email", value: string() },
        { kind: "phone", value: string() },
      ]).setDefault({ kind: "email", value: "a@b.com" }),
    });

    expect(convertSchema(schema, ctx)).toEqual({
      type: "object",
      properties: {
        contact: {
          oneOf: [
            {
              type: "object",
              properties: { kind: { const: "email" }, value: { type: "string" } },
              required: ["kind", "value"],
            },
            {
              type: "object",
              properties: { kind: { const: "phone" }, value: { type: "string" } },
              required: ["kind", "value"],
            },
          ],
          default: { kind: "email", value: "a@b.com" },
        },
      },
    });
  });

  describe("strict mode", () => {
    const strictCtx: ConversionContext = { ...ctx, strict: true };

    it("converts a literal, inferring type from its value (including null)", () => {
      expect(convertSchema(literal("admin"), strictCtx)).toEqual({ const: "admin", type: "string" });
      expect(convertSchema(literal(null), strictCtx)).toEqual({ const: null, type: "null" });
    });

    it("lists every object field as required, widening non-mandatory ones to also accept null", () => {
      const schema = object({
        name: string(),
        nickname: string().optional(),
        role: string().setRequired(eq(ref("type"), v("admin"))),
        conditional: string().setIncluded(eq(ref("type"), v("admin"))),
      });

      expect(convertSchema(schema, strictCtx)).toEqual({
        type: "object",
        additionalProperties: false,
        properties: {
          name: { type: "string" },
          nickname: { anyOf: [{ type: "string" }, { type: "null" }] },
          role: { anyOf: [{ type: "string" }, { type: "null" }] },
          conditional: { anyOf: [{ type: "string" }, { type: "null" }] },
        },
        required: ["name", "nickname", "role", "conditional"],
      });
    });

    it("marks every discriminated union member additionalProperties:false with a fully-required, typed discriminator", () => {
      const schema: Schema = {
        type: "discriminated_union",
        key: "kind",
        schemas: [
          { kind: "a", value: string() },
          { kind: "b", value: number(), meta: "ignored" },
        ],
      };

      expect(convertSchema(schema, strictCtx)).toEqual({
        oneOf: [
          {
            type: "object",
            additionalProperties: false,
            properties: { kind: { const: "a", type: "string" }, value: { type: "string" } },
            required: ["kind", "value"],
          },
          {
            type: "object",
            additionalProperties: false,
            properties: { kind: { const: "b", type: "string" }, value: { type: "number" } },
            required: ["kind", "value"],
          },
        ],
      });
    });

    it("wraps private fields in a fully-required, additionalProperties:false plain/masked shape", () => {
      const schema = string().setPrivate(true);

      expect(convertSchema(schema, strictCtx)).toEqual({
        oneOf: [
          {
            type: "object",
            additionalProperties: false,
            properties: { state: { const: "plain", type: "string" }, value: { type: "string" } },
            required: ["state", "value"],
          },
          {
            type: "object",
            additionalProperties: false,
            properties: { state: { const: "masked", type: "string" }, value: { type: "string" } },
            required: ["state", "value"],
          },
        ],
      });
    });
  });

  describe("unionKeyword", () => {
    it("switches a discriminated union's keyword to anyOf, independently of strict", () => {
      const schema: Schema = {
        type: "discriminated_union",
        key: "kind",
        schemas: [{ kind: "a", value: string() }],
      };

      expect(convertSchema(schema, { ...ctx, unionKeyword: "anyOf" })).toEqual({
        anyOf: [
          {
            type: "object",
            properties: { kind: { const: "a" }, value: { type: "string" } },
            required: ["kind", "value"],
          },
        ],
      });
    });

    it("switches the private-field wrapper's keyword to anyOf, independently of strict", () => {
      const schema = string().setPrivate(true);

      expect(convertSchema(schema, { ...ctx, unionKeyword: "anyOf" })).toEqual({
        anyOf: [
          {
            type: "object",
            properties: { state: { const: "plain" }, value: { type: "string" } },
            required: ["state"],
          },
          {
            type: "object",
            properties: { state: { const: "masked" }, value: { type: "string" } },
            required: ["state", "value"],
          },
        ],
      });
    });
  });
});
